// Personalized report requests from people who did not (yet) purchase.
// No database: the request is forwarded to the founder's email/CRM automation (LEAD_WEBHOOK_URL,
// e.g. a Zapier/Make/Klaviyo/Mailchimp webhook) which sends the report and records consent.
import { HttpError } from './core.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const clip = (v, n = 300) => (typeof v === 'string' ? v.slice(0, n) : undefined);

export function sanitizeLead(body) {
  const email = typeof body?.email === 'string' ? body.email.trim() : '';
  if (!EMAIL_RE.test(email) || email.length > 200) throw new HttpError(400, 'Please enter a valid email address.', 'bad_email');
  if (body.consentReport !== true) throw new HttpError(400, 'Please confirm you want your report emailed to you.', 'no_consent');
  const r = body.report && typeof body.report === 'object' ? body.report : {};
  return {
    email,
    firstName: clip(body.firstName, 60),
    consent: {
      report: true,
      marketing: body.consentMarketing === true,
      text: clip(body.consentText, 500),
      at: new Date().toISOString(),
    },
    source: clip(body.source, 60) || 'pressure-check',
    campaign: clip(body.campaign, 60),
    report: {
      title: clip(r.title, 120),
      concern: clip(r.concern, 120),
      principle: clip(r.principle, 60),
      urgency: clip(r.urgency, 20),
      answers: Array.isArray(r.answers) ? r.answers.slice(0, 6).map((a) => ({ q: clip(a?.q, 200), a: clip(a?.a, 200) })) : [],
      awareness: clip(r.awareness, 1200),
      perspective: clip(r.perspective, 1200),
      actions: Array.isArray(r.actions) ? r.actions.slice(0, 5).map((x) => clip(x, 300)) : [],
      nextStep: clip(r.nextStep, 400),
    },
  };
}

export async function submitLead(env, body, fetchImpl = fetch) {
  const url = env.LEAD_WEBHOOK_URL || '';
  if (!/^https:\/\//.test(url) && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//.test(url)) throw new HttpError(503, 'Emailed reports are not available yet. You can download your report now.', 'lead_not_configured');
  const lead = sanitizeLead(body);
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 8000);
  try {
    const res = await fetchImpl(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(env.LEAD_WEBHOOK_SECRET ? { 'X-LawAid-Secret': env.LEAD_WEBHOOK_SECRET } : {}) },
      body: JSON.stringify(lead),
      signal: ctrl.signal,
    });
    if (!res.ok) throw new HttpError(502, 'We could not send your report right now. Please download it instead.', 'lead_failed');
  } catch (e) {
    if (e instanceof HttpError) throw e;
    throw new HttpError(502, 'We could not send your report right now. Please download it instead.', 'lead_failed');
  } finally {
    clearTimeout(t);
  }
  return { ok: true };
}
