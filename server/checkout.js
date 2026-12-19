// POST /api/checkout → creates a Stripe Checkout Session and returns its URL.
//
// The browser only says which items (skus) and how many. The price, currency and
// product name always come from src/product.js on the server, so nobody can
// change what they pay by editing the request.
//
// Stock: before opening a checkout it counts what's sold and held in Stripe
// (stock-levels.js) and refuses anything past the numbers in product.js.
// The checkout then holds those items until it's paid or expires (31 min).
// POST { cancel: "cs_…" } releases a hold early when the shopper backs out of
// paying. It only ever touches an unpaid, still-open checkout: a paid order
// can't be cancelled or refunded from the site, only by you in Stripe.
//
// Settings (env):
//   STRIPE_SECRET_KEY        required. sk_test_… while testing, sk_live_… to go live.
//   STRIPE_SHIP_COUNTRIES    optional. Comma-separated ISO codes, e.g. "US,CA,GB". Default "US".
//   STRIPE_SHIPPING_RATES    optional. Comma-separated Shipping Rate ids (shr_…) made in the
//                            Stripe Dashboard. Without it: tee-only orders show "Shipping included" at $0,
//                            and orders with hats pay the hat's flat fee (src/product.js).
import { CURRENCY, maxPerOrder, shippingFor, skuInfo } from '../src/product.js';
import { DROP, HOLD_SECONDS, skuMetadata, stockLevels } from './stock-levels.js';
import { json, list, onlyMethod, stripeClient } from './util.js';

const MAX_TOTAL = 20;
const PAGES = ['/', '/drop-03', '/drop-04/']; // where shoppers can be sent back to

/** Turn whatever the browser sent into clean { sku, qty } lines, or throw. */
export function cleanItems(raw) {
  if (!Array.isArray(raw) || raw.length === 0) throw new Error('Your bag is empty.');
  const merged = new Map();
  for (const item of raw.slice(0, 20)) {
    const id = typeof item?.sku === 'string' ? item.sku : typeof item?.size === 'string' ? item.size : ''; // older bags sent { size }
    const qty = Number(item?.qty);
    if (!skuInfo(id)) throw new Error('Something in your bag is no longer available.');
    if (!Number.isInteger(qty) || qty < 1) throw new Error('Check the quantities in your bag.');
    merged.set(id, Math.min(maxPerOrder(id), (merged.get(id) || 0) + qty));
  }
  const lines = [...merged].map(([sku, qty]) => ({ sku, qty }));
  // pre-order items (no stock limit) don't count toward the cap
  const stocked = lines.filter((l) => skuInfo(l.sku).stock != null);
  if (stocked.reduce((n, l) => n + l.qty, 0) > MAX_TOTAL) throw new Error(`Up to ${MAX_TOTAL} tees per order.`);
  return lines;
}

/** "Size M" / "One size", plus the shipping note, for the Stripe line. */
function lineDescription({ size, product }) {
  const sizeText = product.sizes.length > 1 ? `Size ${size}` : size;
  const note = product.preorder?.checkoutNote;
  return note ? `${sizeText} · ${note}` : sizeText;
}

const soldOutMessage = ({ size, product }, left) => {
  const what = product.sizes.length > 1 ? `the ${product.short.toLowerCase()} in size ${size}` : `the ${product.short.toLowerCase()}`;
  return left === 0 ? `Sorry, ${what} just sold out.` : `Only ${left} left of ${what}.`;
};

export async function checkout(req, env) {
  const bad = onlyMethod(req, 'POST');
  if (bad) return bad;

  const key = env.STRIPE_SECRET_KEY;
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
  const stripe = stripeClient(key);

  // Shopper came back without paying: release the items that checkout was holding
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
  const short = lines.find(({ sku, qty }) => qty > levels[sku].left);
  if (short) {
    const error = soldOutMessage(skuInfo(short.sku), levels[short.sku].left);
    return json({ error, left: Object.fromEntries(Object.entries(levels).map(([k, v]) => [k, v.left])) }, 409);
  }

  const origin = new URL(req.url).origin;
  const back = PAGES.includes(body?.from) ? body.from : '/'; // return shoppers to the page they came from
  // Readable in the Stripe Dashboard and the stock emails: "Tee M×1, Hat×1"
  const summary = lines
    .map(({ sku, qty }) => {
      const { size, product } = skuInfo(sku);
      return `${product.short}${product.sizes.length > 1 ? ` ${size}` : ''}×${qty}`;
    })
    .join(', ');
  const shippingRates = list(env.STRIPE_SHIPPING_RATES);
  const shipFee = shippingFor(lines);
  const currency = CURRENCY.toLowerCase();

  try {
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      submit_type: 'pay',
      line_items: lines.map(({ sku, qty }) => {
        const info = skuInfo(sku);
        return {
          quantity: qty,
          price_data: {
            currency,
            unit_amount: Math.round(info.product.price * 100),
            product_data: {
              name: info.product.name,
              description: lineDescription(info),
              // JPG, square: the format Stripe Checkout displays most reliably
              images: origin.startsWith('https://') ? [`${origin}${info.product.thumb}`] : undefined,
              metadata: { sku, size: info.size },
            },
          },
        };
      }),
      shipping_address_collection: { allowed_countries: list(env.STRIPE_SHIP_COUNTRIES, ['US']) },
      // Tees ship free (a $0 "Shipping included" line); an order with hats pays the
      // hat's flat fee once (src/product.js). Shipping Rates set in Stripe and listed
      // in STRIPE_SHIPPING_RATES replace both.
      shipping_options: shippingRates.length
        ? shippingRates.map((id) => ({ shipping_rate: id }))
        : [{ shipping_rate_data: shipFee
            ? { type: 'fixed_amount', display_name: 'Shipping', fixed_amount: { amount: Math.round(shipFee * 100), currency } }
            : { type: 'fixed_amount', display_name: 'Shipping included', fixed_amount: { amount: 0, currency } } }],
      // Save every buyer as a Stripe Customer (name, email, address), so orders show who
      // bought in the Dashboard's Payments and Customers lists, not only on each payment.
      customer_creation: 'always',
      metadata: { drop: DROP, items: summary, ...skuMetadata(lines) },
      expires_at: Math.floor(Date.now() / 1000) + HOLD_SECONDS,
      // the Payments list's Description column then reads e.g. "Tee L×1, Hat×1"
      payment_intent_data: { description: summary, metadata: { items: summary } },
      success_url: `${origin}${back}?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}${back}?checkout=cancelled`,
    });
    return json({ url: session.url, id: session.id });
  } catch (e) {
    console.error('[checkout] Stripe error:', e?.type, e?.message);
    return json({ error: 'Checkout could not open. Please try again.' }, 502);
  }
}
