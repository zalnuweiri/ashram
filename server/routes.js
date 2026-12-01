// The site's API in one place. `handle(request, env)` works on any host that
// speaks standard Request/Response: Cloudflare (functions/), Netlify
// (netlify/functions/) and `npm run dev` (vite.config.js) are each a few lines
// that pass the request and their settings in here.
import { checkout } from './checkout.js';
import { form } from './form.js';
import { stock } from './stock.js';
import { webhook } from './webhook.js';
import { json } from './util.js';

export const ROUTES = {
  '/api/checkout': checkout,
  '/api/stock': stock,
  '/api/stripe-webhook': webhook,
  '/api/form': form,
};

export function handle(req, env = {}) {
  const path = new URL(req.url).pathname.replace(/\/+$/, '');
  const route = ROUTES[path];
  return route ? route(req, env) : json({ error: 'Not found' }, 404);
}
