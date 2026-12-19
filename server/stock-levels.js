// Live stock per sku, worked out from Stripe so there's nothing else to keep in sync.
//
//   sold  = items in completed checkouts. Refunds don't change this: a refunded
//           item may already be shipped, so nothing goes back on sale by itself.
//           If one comes back to you, raise its number in src/product.js.
//   held  = items in checkouts someone has open right now (they expire after
//           HOLD_SECONDS, which releases the hold)
//   left  = stock − sold − held   → what the shop can still sell
//
// Each checkout we create records its skus in metadata (qty_S, qty_HAT, …).
// The tee's skus are its size labels, so its earliest orders still count; orders
// from before metadata existed at all are read from the older "items" summary.
import { NO_LIMIT, SKUS } from '../src/product.js';

export const DROP = 'drop-01'; // marks checkouts made by this shop (kept from the first drop)
export const HOLD_SECONDS = 31 * 60; // Stripe's minimum checkout lifetime is 30 min
const IDS = SKUS.map((s) => s.sku);

/** { qty_<sku>: n } metadata for a new checkout. */
export function skuMetadata(lines) {
  return Object.fromEntries(lines.map(({ sku, qty }) => [`qty_${sku}`, String(qty)]));
}

/** Which skus (and how many) a checkout session is for. {} if it isn't one of ours. */
export function skuCounts(session) {
  const m = session?.metadata || {};
  if (m.drop && m.drop !== DROP) return {};
  const counts = {};
  for (const sku of IDS) {
    const n = parseInt(m[`qty_${sku}`], 10);
    if (n > 0) counts[sku] = n;
  }
  if (!Object.keys(counts).length && m.items) {
    for (const part of m.items.split(',')) {
      const [sku, n] = part.trim().split('×');
      const q = parseInt(n, 10);
      if (IDS.includes(sku) && q > 0) counts[sku] = (counts[sku] || 0) + q;
    }
  }
  return counts;
}

/** Live levels per sku: { S: { stock, sold, held, left }, HAT: {…}, … } */
export async function stockLevels(stripe) {
  const sold = Object.fromEntries(IDS.map((s) => [s, 0]));
  const held = { ...sold };

  for await (const s of stripe.checkout.sessions.list({ status: 'complete', limit: 100 })) {
    for (const [sku, n] of Object.entries(skuCounts(s))) sold[sku] += n;
  }
  for await (const s of stripe.checkout.sessions.list({ status: 'open', limit: 100 })) {
    for (const [sku, n] of Object.entries(skuCounts(s))) held[sku] += n;
  }

  return Object.fromEntries(
    SKUS.map(({ sku, stock }) => [sku, { stock, sold: sold[sku], held: held[sku], left: stock == null ? NO_LIMIT : Math.max(0, stock - sold[sku] - held[sku]) }])
  );
}
