// Small helpers shared by every handler. Nothing here knows which host runs it:
// handlers take a standard Request plus an `env` object of settings and return a
// standard Response, so the same code runs on Cloudflare, Netlify or Vite dev.
import Stripe from 'stripe';

export const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers },
  });

export const onlyMethod = (req, method) =>
  req.method === method ? null : new Response('Method not allowed', { status: 405, headers: { allow: method } });

/** Comma-separated setting → array. */
export const list = (v, fallback = []) => (v ? String(v).split(',').map((s) => s.trim()).filter(Boolean) : fallback);

// fetch + Web Crypto work the same in Node and in Workers, so use them everywhere
export const stripeClient = (key) => new Stripe(key, { httpClient: Stripe.createFetchHttpClient() });
export const webCrypto = Stripe.createSubtleCryptoProvider();

/** Send a plain-text email through Resend. Returns false when not configured or it fails. */
export async function sendEmail(env, { subject, text, replyTo }) {
  const key = env.RESEND_API_KEY;
  const to = list(env.ALERT_EMAIL);
  if (!key || !to.length) {
    console.warn('[email] not sent (RESEND_API_KEY / ALERT_EMAIL not set):', subject);
    return false;
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      from: env.ALERT_FROM || 'Al-Ashram shop <onboarding@resend.dev>',
      to,
      subject,
      text,
      ...(replyTo ? { reply_to: replyTo } : {}),
    }),
  });
  if (!res.ok) console.error('[email] failed:', res.status, await res.text());
  return res.ok;
}
