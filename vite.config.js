import { defineConfig, loadEnv } from 'vite';

// In development, serve the shared API (server/routes.js) at /api/* so the whole
// flow works with `npm run dev`. Settings come from .env (not VITE_-prefixed, so
// they never reach the browser bundle). In production Cloudflare or Netlify runs it.
function devApi(env) {
  return {
    name: 'al-ashram-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url.startsWith('/api/')) return next();
        try {
          const { handle } = await server.ssrLoadModule('/server/routes.js');
          const chunks = [];
          for await (const c of req) chunks.push(c);
          const request = new Request(`http://${req.headers.host}${req.url}`, {
            method: req.method,
            headers: Object.entries(req.headers).filter(([, v]) => typeof v === 'string'),
            body: req.method === 'POST' ? Buffer.concat(chunks) : undefined,
          });
          const response = await handle(request, env);
          res.statusCode = response.status;
          response.headers.forEach((v, k) => res.setHeader(k, v));
          res.end(Buffer.from(await response.arrayBuffer()));
        } catch (e) {
          console.error('[api dev]', e);
          res.statusCode = 500;
          res.end(JSON.stringify({ error: 'Something went wrong.' }));
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), ''), ...process.env };
  return {
    plugins: [devApi(env)],
    // two pages: the shop (also served at /drop-03) and the Drop 04 hats page
    build: { rollupOptions: { input: { main: 'index.html', drop04: 'drop-04/index.html' } } },
  };
});
