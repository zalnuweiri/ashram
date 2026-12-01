// GET /api/stock → how many shirts are left in each size, e.g. { left: { S: 4, M: 0, … } }
// The shop calls this on load to mark sold-out sizes. Cached at Netlify's edge
// for a few seconds so busy moments don't hammer Stripe; checkout itself always
// re-checks live, so a slightly stale page can never oversell.
import Stripe from 'stripe';
import { stockLevels } from '../lib/stock.mjs';

export default async function handler(req) {
  if (req.method !== 'GET') return new Response('Method not allowed', { status: 405, headers: { allow: 'GET' } });
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return Response.json({ error: 'Stock is not set up yet.' }, { status: 503 });
  try {
    const levels = await stockLevels(new Stripe(key));
    return Response.json(
      { left: Object.fromEntries(Object.entries(levels).map(([k, v]) => [k, v.left])) },
      { headers: { 'cache-control': 'public, max-age=0, must-revalidate', 'netlify-cdn-cache-control': 'public, s-maxage=15, stale-while-revalidate=30' } }
    );
  } catch (e) {
    console.error('[stock]', e?.type, e?.message);
    return Response.json({ error: 'Could not read stock.' }, { status: 502 });
  }
}

export const config = { path: '/api/stock' };
