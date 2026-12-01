// Live stock, worked out from Stripe so there's nothing else to keep in sync.
//
//   sold  = shirts in completed checkouts. Refunds don't change this: a refunded
//           shirt may already be shipped, so nothing goes back on sale by itself.
//           If one comes back to you, raise its number in src/product.js.
//   held  = shirts in checkouts someone has open right now (they expire after
//           HOLD_SECONDS, which releases the hold)
//   left  = stock − sold − held   → what the shop can still sell
//
// Each checkout we create records its sizes in metadata (qty_S, qty_M, …).
// Orders placed before that existed are read from the older "items" summary.
import { PRODUCT } from '../../src/product.js';

export const DROP = 'drop-01';
export const HOLD_SECONDS = 31 * 60; // Stripe's minimum checkout lifetime is 30 min
const SIZES = PRODUCT.sizes.map((s) => s.label);

/** { size: qty } metadata for a new checkout. */
export function sizeMetadata(lines) {
  return Object.fromEntries(lines.map(({ size, qty }) => [`qty_${size}`, String(qty)]));
}

/** Which sizes (and how many) a checkout session is for. {} if it isn't one of ours. */
export function sizeCounts(session) {
  const m = session?.metadata || {};
  if (m.drop && m.drop !== DROP) return {};
  const counts = {};
  for (const size of SIZES) {
    const n = parseInt(m[`qty_${size}`], 10);
    if (n > 0) counts[size] = n;
  }
  if (!Object.keys(counts).length && m.items) {
    for (const part of m.items.split(',')) {
      const [size, n] = part.trim().split('×');
      const q = parseInt(n, 10);
      if (SIZES.includes(size) && q > 0) counts[size] = (counts[size] || 0) + q;
    }
  }
  return counts;
}

/** Live levels per size: { S: { stock, sold, held, left }, … } */
export async function stockLevels(stripe) {
  const sold = Object.fromEntries(SIZES.map((s) => [s, 0]));
  const held = { ...sold };

  for await (const s of stripe.checkout.sessions.list({ status: 'complete', limit: 100 })) {
    for (const [size, n] of Object.entries(sizeCounts(s))) sold[size] += n;
  }
  for await (const s of stripe.checkout.sessions.list({ status: 'open', limit: 100 })) {
    for (const [size, n] of Object.entries(sizeCounts(s))) held[size] += n;
  }

  return Object.fromEntries(
    PRODUCT.sizes.map(({ label, stock }) => [
      label,
      { stock, sold: sold[label], held: held[label], left: Math.max(0, stock - sold[label] - held[label]) },
    ])
  );
}

/** Before Stripe answers (or if it can't), assume everything in product.js is available. */
export const fallbackLevels = () =>
  Object.fromEntries(PRODUCT.sizes.map(({ label, stock }) => [label, { stock, sold: 0, held: 0, left: stock }]));
