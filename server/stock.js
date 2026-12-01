// GET /api/stock → how many shirts are left in each size, e.g. { left: { S: 4, M: 0, … } }
// The shop calls this on load to mark sold-out sizes. Checkout always re-checks
// live, so a slightly stale answer here can never oversell.
import { stockLevels } from './stock-levels.js';
import { json, onlyMethod, stripeClient } from './util.js';

export async function stock(req, env) {
  const bad = onlyMethod(req, 'GET');
  if (bad) return bad;
  if (!env.STRIPE_SECRET_KEY) return json({ error: 'Stock is not set up yet.' }, 503);
  try {
    const levels = await stockLevels(stripeClient(env.STRIPE_SECRET_KEY));
    return json({ left: Object.fromEntries(Object.entries(levels).map(([k, v]) => [k, v.left])) }, 200, {
      // browsers always ask again; a CDN in front may reuse the answer for 15s
      'cache-control': 'public, max-age=0, must-revalidate',
      'cdn-cache-control': 'public, s-maxage=15, stale-while-revalidate=30',
    });
  } catch (e) {
    console.error('[stock]', e?.type, e?.message);
    return json({ error: 'Could not read stock.' }, 502);
  }
}
