import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { defineConfig, loadEnv } from 'vite';
import { SHARE, shareTags } from './src/share.js';

// Link previews: swap each page's <!-- share:<page> --> marker for its tags from
// src/share.js. Then write the product pages: the same page again with each product's
// own preview. dist/drop-03.html is served at /drop-03 (the tee) and
// dist/drop-04/index.html at /drop-04/ (the hat); src/main.js opens on that product.
function sharePreviews() {
  const block = (page) => `<!--share-->\n  ${shareTags(SHARE[page])}\n  <!--/share-->`;
  let outDir;
  return {
    name: 'al-ashram-share',
    configResolved(c) { outDir = resolve(c.root, c.build.outDir); },
    transformIndexHtml: (html) =>
      html.replace(/<!-- share:(\w+)[^>]*-->/, (_, page) => {
        if (!SHARE[page]) throw new Error(`src/share.js has no "${page}" entry`);
        return block(page);
      }),
    async closeBundle() {
      const home = await readFile(resolve(outDir, 'index.html'), 'utf8').catch(() => null);
      if (!home) return; // dev server, nothing built
      const page = (name) => {
        const html = home.replace(/<!--share-->[\s\S]*?<!--\/share-->/, block(name));
        if (html === home) throw new Error('index.html is missing its share marker');
        return html;
      };
      await writeFile(resolve(outDir, 'drop-03.html'), page('drop03'));
      await mkdir(resolve(outDir, 'drop-04'), { recursive: true });
      await writeFile(resolve(outDir, 'drop-04', 'index.html'), page('drop04'));
    },
  };
}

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
    plugins: [devApi(env), sharePreviews()],
  };
});
