import { defineConfig, loadEnv } from 'vite';

// In development, serve the Netlify functions at /api/checkout and /api/stock so the
// whole flow works with `npm run dev`. Secrets come from .env (not VITE_-prefixed,
// so they never reach the browser bundle). On Netlify the real function runs.
function checkoutApi() {
  return {
    name: 'al-ashram-checkout-api',
    configureServer(server) {
      const routes = { '/api/checkout': 'checkout', '/api/stock': 'stock' };
      server.middlewares.use(async (req, res, next) => {
        const path = req.url.split('?')[0];
        if (!routes[path]) return next();
        try {
          const { default: handler } = await server.ssrLoadModule(`/netlify/functions/${routes[path]}.mjs`);
          const chunks = [];
          for await (const c of req) chunks.push(c);
          const origin = `http://${req.headers.host}`;
          const request = new Request(origin + req.url, {
            method: req.method,
            headers: { 'content-type': req.headers['content-type'] || 'application/json' },
            body: req.method === 'POST' ? Buffer.concat(chunks) : undefined,
          });
          const response = await handler(request);
          res.statusCode = response.status;
          response.headers.forEach((v, k) => res.setHeader(k, v));
          res.end(Buffer.from(await response.arrayBuffer()));
        } catch (e) {
          console.error('[checkout dev]', e);
          res.statusCode = 500;
          res.end(JSON.stringify({ error: 'Checkout could not open.' }));
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  for (const k of ['STRIPE_SECRET_KEY', 'STRIPE_SHIP_COUNTRIES', 'STRIPE_SHIPPING_RATES']) {
    if (env[k] && !process.env[k]) process.env[k] = env[k];
  }
  return {
    plugins: [checkoutApi()],
    // two pages: the shop (also served at /drop-03) and the Drop 04 hats page
    build: { rollupOptions: { input: { main: 'index.html', drop04: 'drop-04/index.html' } } },
  };
});
