// POST /api/stripe-webhook ← Stripe calls this after each completed payment.
// If that sale pushes stock past one of its product's alert thresholds (src/product.js),
// it emails you a stock report. Stock itself is enforced at checkout, so this
// is a heads-up for reordering, not the thing that prevents overselling.
//
// Settings (env):
//   STRIPE_SECRET_KEY       already set for checkout
//   STRIPE_WEBHOOK_SECRET   whsec_… shown on this endpoint in Stripe → Developers → Webhooks
//   RESEND_API_KEY          re_… from resend.com
//   ALERT_EMAIL             where alerts go. With Resend's default sender this must be
//                           the email you signed up to Resend with.
//   ALERT_FROM              optional. Defaults to Resend's test sender until you verify a domain.
import { PRODUCTS, skuInfo } from '../src/product.js';
import { skuCounts, stockLevels } from './stock-levels.js';
import { onlyMethod, sendEmail, stripeClient, webCrypto } from './util.js';

const ok = () => new Response('ok');

/** Thresholds a sale crossed: the lowest one passed on the way from `before` to `after`. */
function crossed(before, after, thresholds) {
  const hit = thresholds.filter((t) => before > t && after <= t);
  return hit.length ? Math.min(...hit) : null;
}

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** What to tell you about, given { sku: qty } in this order and stock after it. Thresholds per product. */
export function stockAlerts(order, levels) {
  const alerts = [];
  const paidLeft = (sku) => levels[sku].stock - levels[sku].sold;
  for (const p of Object.values(PRODUCTS)) {
    const skus = p.sizes.map((s) => s.sku);
    const bought = skus.reduce((n, sku) => n + (order[sku] || 0), 0);
    if (!bought || p.sizes.some((s) => s.stock == null)) continue; // unlimited (pre-order): nothing to warn about
    const word = p.short.toLowerCase();
    const totalStock = p.sizes.reduce((n, s) => n + s.stock, 0);
    const totalAfter = skus.reduce((n, sku) => n + paidLeft(sku), 0);
    if (crossed(totalAfter + bought, totalAfter, p.alerts.totalLeft) !== null) {
      alerts.push(totalAfter === 0
        ? `${p.short}s are sold out: all ${plural(totalStock, word)}.`
        : `${plural(totalAfter, word)} left in total (${totalStock - totalAfter} of ${totalStock} sold).`);
    }
    if (p.sizes.length > 1) {
      for (const sku of skus) {
        if (!order[sku]) continue;
        const after = paidLeft(sku);
        if (crossed(after + order[sku], after, p.alerts.sizeLeft) !== null) {
          alerts.push(after === 0 ? `${p.short} size ${skuInfo(sku).size} is sold out.` : `${p.short} size ${skuInfo(sku).size} is down to ${after} left.`);
        }
      }
    }
  }
  return alerts;
}

const label = (sku) => {
  const { size, product } = skuInfo(sku);
  return product.sizes.length > 1 ? `${product.short} ${size}` : product.short;
};

function report(order, levels) {
  const rows = Object.entries(levels).map(([sku, l]) => {
    const pending = l.held ? `, ${l.held} in open checkouts` : '';
    if (l.stock == null) return `  ${label(sku).padEnd(8)} ${l.sold} sold, no limit (pre-order${pending})`;
    return `  ${label(sku).padEnd(8)} ${String(l.stock - l.sold).padStart(3)} left of ${l.stock}  (${l.sold} sold${pending})`;
  });
  const orderLine = Object.entries(order).map(([sku, n]) => `${label(sku)}×${n}`).join(', ');
  return [`This order: ${orderLine}`, '', 'Stock now:', ...rows, '', 'Orders and shipping addresses are in Stripe → Payments.'].join('\n');
}

export async function webhook(req, env) {
  const bad = onlyMethod(req, 'POST');
  if (bad) return bad;
  const { STRIPE_SECRET_KEY: key, STRIPE_WEBHOOK_SECRET: secret } = env;
  if (!key || !secret) {
    console.error('[webhook] STRIPE_SECRET_KEY / STRIPE_WEBHOOK_SECRET not set');
    return new Response('Not configured', { status: 503 });
  }

  const stripe = stripeClient(key);
  let event;
  try {
    event = await stripe.webhooks.constructEventAsync(await req.text(), req.headers.get('stripe-signature'), secret, undefined, webCrypto);
  } catch (e) {
    console.warn('[webhook] bad signature:', e?.message);
    return new Response('Bad signature', { status: 400 });
  }

  const paid =
    (event.type === 'checkout.session.completed' && event.data.object.payment_status === 'paid') ||
    event.type === 'checkout.session.async_payment_succeeded';
  if (!paid) return ok();

  const order = skuCounts(event.data.object);
  if (!Object.keys(order).length) return ok(); // not a shop order

  try {
    const levels = await stockLevels(stripe);
    const alerts = stockAlerts(order, levels);
    if (alerts.length) await sendEmail(env, { subject: `Al-Ashram stock: ${alerts[0]}`, text: [...alerts, '', report(order, levels)].join('\n') });
  } catch (e) {
    console.error('[webhook]', e?.type, e?.message);
    return new Response('Retry', { status: 500 }); // Stripe will retry
  }
  return ok();
}
