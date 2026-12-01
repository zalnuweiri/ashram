// Netlify Function: the same shared handlers as Cloudflare (server/), so the site
// still deploys to Netlify unchanged. Settings come from Netlify's environment variables.
import { handle, ROUTES } from '../../server/routes.js';

export default (request) => handle(request, process.env);

export const config = { path: Object.keys(ROUTES) };
