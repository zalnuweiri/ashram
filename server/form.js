// POST /api/form ← the site's two forms (international shipping, Drop 04 notify-me).
// Each submission is emailed to ALERT_EMAIL through Resend, with Reply-To set to
// the visitor, so you can answer straight from your inbox.
//
// Settings (env): RESEND_API_KEY, ALERT_EMAIL, optional ALERT_FROM (same as stock alerts).
import { json, onlyMethod, sendEmail } from './util.js';

// The only forms we accept, and the fields each one may send
const FORMS = {
  international: { subject: 'International shipping request', fields: ['name', 'email', 'country', 'message'] },
  'drop-04-notify': { subject: 'Drop 04: notify me', fields: ['email'] },
};
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_LEN = 2000;

export async function form(req, env) {
  const bad = onlyMethod(req, 'POST');
  if (bad) return bad;

  let data;
  try {
    data = await req.formData();
  } catch {
    return json({ error: 'Bad request.' }, 400);
  }

  // Honeypot: people never see this field, bots fill it. Pretend it worked.
  if (data.get('bot-field')) return json({ ok: true });

  const spec = FORMS[data.get('form-name')];
  if (!spec) return json({ error: 'Unknown form.' }, 400);

  const values = Object.fromEntries(spec.fields.map((f) => [f, String(data.get(f) ?? '').trim().slice(0, MAX_LEN)]));
  if (spec.fields.some((f) => !values[f])) return json({ error: 'Please fill in every field.' }, 400);
  if (!EMAIL.test(values.email)) return json({ error: 'Please check your email address.' }, 400);

  if (!env.RESEND_API_KEY || !env.ALERT_EMAIL) {
    console.error('[form] RESEND_API_KEY / ALERT_EMAIL not set');
    return json({ error: 'This form is not set up yet.' }, 503);
  }

  const text = [...spec.fields.map((f) => `${f[0].toUpperCase()}${f.slice(1)}: ${values[f]}`), '', 'Reply to this email to answer them.'].join('\n');
  const sent = await sendEmail(env, { subject: `Al-Ashram: ${spec.subject}`, text, replyTo: values.email });
  return sent ? json({ ok: true }) : json({ error: "That didn't send. Please try again in a moment." }, 502);
}
