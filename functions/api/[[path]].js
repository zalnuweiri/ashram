// Cloudflare Pages Function: every /api/* request goes to the shared handlers in
// server/. Settings come from Cloudflare → your Pages project → Settings →
// Variables and Secrets (see .env.example for the names).
import { handle } from '../../server/routes.js';

export const onRequest = ({ request, env }) => handle(request, env);
