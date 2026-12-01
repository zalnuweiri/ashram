// POST /api/checkout → creates a Stripe Checkout Session and returns its URL.
//
// The browser only says which sizes and how many. The price, currency and
// product name always come from src/product.js on the server, so nobody can
// change what they pay by editing the request.
//
// Stock: before opening a checkout it counts what's sold and held in Stripe
// (netlify/lib/stock.mjs) and refuses anything past the numbers in product.js.
// The checkout then holds those shirts until it's paid or expires (31 min).
// POST { cancel: "cs_…" } releases a hold early when the shopper backs out of
// paying. It only ever touches an unpaid, still-open checkout: a paid order
// can't be cancelled or refunded from the site, only by you in Stripe.
//
// Environment variables (Netlify → Site configuration → Environment variables,
// or .env for local dev; never commit them):
//   STRIPE_SECRET_KEY        required. sk_test_… while testing, sk_live_… to go live.
//   STRIPE_SHIP_COUNTRIES    optional. Comma-separated ISO codes, e.g. "US,CA,GB". Default "US".
//   STRIPE_SHIPPING_RATES    optional. Comma-separated Shipping Rate ids (shr_…) made in the
//                            Stripe Dashboard. Without it, checkout shows "Shipping included" at $0.
import Stripe from 'stripe';
import { PRODUCT } from '../../src/product.js';
import { DROP, HOLD_SECONDS, sizeMetadata, stockLevels } from '../lib/stock.mjs';

const MAX_PER_SIZE = 10;
const MAX_TOTAL = 20;

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

/** Turn whatever the browser sent into clean { size, qty } lines, or throw. */
export function cleanItems(raw) {
  if (!Array.isArray(raw) || raw.length === 0) throw new Error('Your bag is empty.');
  const sizes = new Map(PRODUCT.sizes.map((s) => [s.label, s]));
  const merged = new Map();
  for (const item of raw.slice(0, 20)) {
    const size = typeof item?.size === 'string' ? item.size : '';
    const qty = Number(item?.qty);
    const known = sizes.get(size);
    if (!known) throw new Error('That size is not available.');
    if (!Number.isInteger(qty) || qty < 1) throw new Error('Check the quantities in your bag.');
    merged.set(size, Math.min(MAX_PER_SIZE, (merged.get(size) || 0) + qty));
  }
  const lines = [...merged].map(([size, qty]) => ({ size, qty }));
  if (lines.reduce((n, l) => n + l.qty, 0) > MAX_TOTAL) throw new Error(`Up to ${MAX_TOTAL} shirts per order.`);
  return lines;
}

const list = (v, fallback = []) => (v ? v.split(',').map((s) => s.trim()).filter(Boolean) : fallback);

export default async function handler(req) {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405, headers: { allow: 'POST' } });

  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) {
    console.error('[checkout] STRIPE_SECRET_KEY is not set');
    return json({ error: 'Checkout is not set up yet.' }, 503);
  }

  let body, lines;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Bad request.' }, 400);
  }
  const stripe = new Stripe(key);

  // Shopper came back without paying: release the shirts that checkout was holding
  if (typeof body?.cancel === 'string' && /^cs_[A-Za-z0-9_]+$/.test(body.cancel)) {
    try {
      const s = await stripe.checkout.sessions.retrieve(body.cancel);
      if (s.status === 'open' && s.metadata?.drop === DROP) await stripe.checkout.sessions.expire(s.id);
    } catch (e) {
      console.warn('[checkout] release failed:', e?.message);
    }
    return json({ ok: true });
  }

  try {
    lines = cleanItems(body?.items);
  } catch (e) {
    return json({ error: e.message }, 400);
  }

  // Never sell past what's in stock
  let levels;
  try {
    levels = await stockLevels(stripe);
  } catch (e) {
    console.error('[checkout] stock check failed:', e?.type, e?.message);
    return json({ error: 'Checkout could not open. Please try again.' }, 502);
  }
  const short = lines.find(({ size, qty }) => qty > levels[size].left);
  if (short) {
    const left = levels[short.size].left;
    const error = left === 0 ? `Size ${short.size} just sold out.` : `Only ${left} left in size ${short.size}.`;
    return json({ error, left: Object.fromEntries(Object.entries(levels).map(([k, v]) => [k, v.left])) }, 409);
  }

  const origin = new URL(req.url).origin;
  const back = body?.from === '/drop-03' ? '/drop-03' : '/'; // return shoppers to the page they came from
  // JPG, square: the format Stripe Checkout displays most reliably
  const image = origin.startsWith('https://') ? [`${origin}/products/shirt-thumb.jpg`] : undefined;
  const summary = lines.map((l) => `${l.size}×${l.qty}`).join(', ');
  const shippingRates = list(process.env.STRIPE_SHIPPING_RATES);

  try {
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      submit_type: 'pay',
      line_items: lines.map(({ size, qty }) => ({
        quantity: qty,
        price_data: {
          currency: PRODUCT.currency.toLowerCase(),
          unit_amount: Math.round(PRODUCT.price * 100),
          product_data: {
            name: PRODUCT.name,
            description: PRODUCT.preorder?.checkoutNote ? `Size ${size} · ${PRODUCT.preorder.checkoutNote}` : `Size ${size}`,
            images: image,
            metadata: { size },
          },
        },
      })),
      shipping_address_collection: { allowed_countries: list(process.env.STRIPE_SHIP_COUNTRIES, ['US']) },
      // Shipping is included in the price: show it on Stripe's page as a $0 line,
      // unless you've set your own Shipping Rates in STRIPE_SHIPPING_RATES.
      shipping_options: shippingRates.length
        ? shippingRates.map((id) => ({ shipping_rate: id }))
        : [{ shipping_rate_data: { type: 'fixed_amount', display_name: 'Shipping included', fixed_amount: { amount: 0, currency: PRODUCT.currency.toLowerCase() } } }],
      metadata: { drop: DROP, items: summary, ...sizeMetadata(lines) },
      expires_at: Math.floor(Date.now() / 1000) + HOLD_SECONDS,
      payment_intent_data: { metadata: { items: summary } },
      success_url: `${origin}${back}?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}${back}?checkout=cancelled`,
    });
    return json({ url: session.url, id: session.id });
  } catch (e) {
    console.error('[checkout] Stripe error:', e?.type, e?.message);
    return json({ error: 'Checkout could not open. Please try again.' }, 502);
  }
}

export const config = { path: '/api/checkout' };
