// POST /api/stripe-webhook ← Stripe calls this after each completed payment.
// If that sale pushes stock past a threshold in STOCK_ALERTS (src/product.js),
// it emails you a stock report. Stock itself is enforced at checkout, so this
// is a heads-up for reordering, not the thing that prevents overselling.
//
// Environment variables (Netlify → Site configuration → Environment variables):
//   STRIPE_SECRET_KEY       already set for checkout
//   STRIPE_WEBHOOK_SECRET   whsec_… shown when you add this endpoint in Stripe → Developers → Webhooks
//   RESEND_API_KEY          re_… from resend.com (free plan is plenty)
//   ALERT_EMAIL             where alerts go. With Resend's default sender this must be
//                           the email you signed up to Resend with.
//   ALERT_FROM              optional. Defaults to Resend's test sender until you verify a domain.
import Stripe from 'stripe';
import { PRODUCT, STOCK_ALERTS } from '../../src/product.js';
import { sizeCounts, stockLevels } from '../lib/stock.mjs';

const ok = () => new Response('ok');

/** Thresholds a sale crossed: the lowest one passed on the way from `before` to `after`. */
function crossed(before, after, thresholds) {
  const hit = thresholds.filter((t) => before > t && after <= t);
  return hit.length ? Math.min(...hit) : null;
}

/** What to tell you about, given remaining-after-paid-orders before and after this sale. */
export function stockAlerts(order, levels) {
  const alerts = [];
  const paidLeft = (size) => levels[size].stock - levels[size].sold;
  for (const [size, n] of Object.entries(order)) {
    const after = paidLeft(size);
    const t = crossed(after + n, after, STOCK_ALERTS.sizeLeft);
    if (t !== null) alerts.push(after === 0 ? `Size ${size} is sold out.` : `Size ${size} is down to ${after} left.`);
  }
  const totalStock = PRODUCT.sizes.reduce((n, s) => n + s.stock, 0);
  const totalAfter = Object.keys(levels).reduce((n, s) => n + paidLeft(s), 0);
  const totalBefore = totalAfter + Object.values(order).reduce((a, b) => a + b, 0);
  const t = crossed(totalBefore, totalAfter, STOCK_ALERTS.totalLeft);
  if (t !== null) {
    alerts.unshift(totalAfter === 0
      ? `Everything is sold out: all ${totalStock} shirts.`
      : `${totalAfter} shirts left in total (${totalStock - totalAfter} of ${totalStock} sold).`);
  }
  return alerts;
}

function report(order, levels) {
  const rows = Object.entries(levels).map(([size, l]) => {
    const pending = l.held ? `, ${l.held} in open checkouts` : '';
    return `  ${size.padEnd(4)} ${String(l.stock - l.sold).padStart(3)} left of ${l.stock}  (${l.sold} sold${pending})`;
  });
  const orderLine = Object.entries(order).map(([s, n]) => `${s}×${n}`).join(', ');
  return [`This order: ${orderLine}`, '', 'Stock now:', ...rows, '', 'Orders and shipping addresses are in Stripe → Payments.'].join('\n');
}

async function sendEmail(subject, text) {
  const { RESEND_API_KEY: key, ALERT_EMAIL: to, ALERT_FROM: from = 'Al-Ashram shop <onboarding@resend.dev>' } = process.env;
  if (!key || !to) {
    console.warn('[webhook] alert not emailed (RESEND_API_KEY / ALERT_EMAIL not set):', subject);
    return;
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from, to: to.split(',').map((s) => s.trim()), subject, text }),
  });
  if (!res.ok) console.error('[webhook] email failed:', res.status, await res.text());
}

export default async function handler(req) {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405, headers: { allow: 'POST' } });
  const { STRIPE_SECRET_KEY: key, STRIPE_WEBHOOK_SECRET: secret } = process.env;
  if (!key || !secret) {
    console.error('[webhook] STRIPE_SECRET_KEY / STRIPE_WEBHOOK_SECRET not set');
    return new Response('Not configured', { status: 503 });
  }

  const stripe = new Stripe(key);
  let event;
  try {
    event = await stripe.webhooks.constructEventAsync(await req.text(), req.headers.get('stripe-signature'), secret);
  } catch (e) {
    console.warn('[webhook] bad signature:', e?.message);
    return new Response('Bad signature', { status: 400 });
  }

  const paid =
    (event.type === 'checkout.session.completed' && event.data.object.payment_status === 'paid') ||
    event.type === 'checkout.session.async_payment_succeeded';
  if (!paid) return ok();

  const order = sizeCounts(event.data.object);
  if (!Object.keys(order).length) return ok(); // not a shop order

  try {
    const levels = await stockLevels(stripe);
    const alerts = stockAlerts(order, levels);
    if (alerts.length) await sendEmail(`Al-Ashram stock: ${alerts[0]}`, [...alerts, '', report(order, levels)].join('\n'));
  } catch (e) {
    console.error('[webhook]', e?.type, e?.message);
    return new Response('Retry', { status: 500 }); // Stripe will retry
  }
  return ok();
}

export const config = { path: '/api/stripe-webhook' };
