/**
 * POST /api/tally-webhook — Tally calls this when someone completes a form.
 *
 * It adds that person to MailerLite, in a group named after the form
 * (e.g. "ISO · Anis Benyoucef · Sat Dec 5"). A MailerLite automation on that
 * group sends the "Your Seat is Confirmed" email.
 *
 * The request body is only used as a pointer: the submission itself is read back
 * from Tally's API with our own key, so a forged call can't add anyone. Only seat
 * forms on /claimaseat and the event sign-up forms below are handled.
 *
 * Needs two Cloudflare secrets: TALLY_API_KEY and MAILERLITE_API_KEY.
 */

// Event sign-up forms (QR code at talks) that should also land in MailerLite.
const EVENT_FORMS = ['vXYkjd', '5XZMjd'];

const ID = /^[A-Za-z0-9]{4,16}$/;
const ok = (body) => new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
const fail = (status, error) => new Response(JSON.stringify({ error }), { status, headers: { 'content-type': 'application/json' } });

async function seatFormIds(env, requestUrl) {
  const page = await env.ASSETS.fetch(new URL('/claimaseat/', requestUrl));
  if (!page.ok) return [];
  const html = await page.text();
  return [...html.matchAll(/form:"https:\/\/tally\.so\/r\/([A-Za-z0-9]{4,16})"/g)].map((m) => m[1]);
}

async function tally(env, path) {
  const res = await fetch(`https://api.tally.so${path}`, { headers: { Authorization: `Bearer ${env.TALLY_API_KEY}` } });
  return res.ok ? res.json() : null;
}

function readPerson(sub) {
  const qs = sub.questions || [];
  const answers = {};
  for (const r of (sub.submission && sub.submission.responses) || []) answers[r.questionId] = r.answer;
  const byType = (type, test) => {
    const q = qs.find((q) => q.type === type && (!test || test(q.title || '')) && answers[q.id] != null);
    return q ? String(answers[q.id]).trim() : '';
  };
  const email = byType('INPUT_EMAIL').toLowerCase();
  const full = byType('INPUT_TEXT', (t) => /name/i.test(t));
  const phone = byType('INPUT_PHONE_NUMBER');
  const [first, ...rest] = full.split(/\s+/).filter(Boolean);
  return { email, first: first || '', last: rest.join(' '), phone };
}

async function mailerlite(env, path, init = {}) {
  return fetch(`https://connect.mailerlite.com/api${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${env.MAILERLITE_API_KEY}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
  });
}

async function groupId(env, name) {
  const res = await mailerlite(env, `/groups?limit=1000&filter[name]=${encodeURIComponent(name)}`);
  if (res.ok) {
    const found = ((await res.json()).data || []).find((g) => g.name === name);
    if (found) return found.id;
  }
  const made = await mailerlite(env, '/groups', { method: 'POST', body: JSON.stringify({ name }) });
  if (!made.ok) return null;
  return (await made.json()).data.id;
}

export async function onRequestPost({ request, env }) {
  if (!env.TALLY_API_KEY || !env.MAILERLITE_API_KEY) return fail(503, 'not_configured');

  let body;
  try {
    body = await request.json();
  } catch (_) {
    return fail(400, 'bad_json');
  }
  const data = (body && body.data) || {};
  const formId = String(data.formId || '');
  const submissionId = String(data.submissionId || data.responseId || '');
  if (body.eventType !== 'FORM_RESPONSE' || !ID.test(formId) || !ID.test(submissionId)) return ok({ ignored: 'not_a_response' });

  const allowed = new Set([...EVENT_FORMS, ...(await seatFormIds(env, request.url))]);
  if (!allowed.has(formId)) return ok({ ignored: 'form_not_handled' });

  // Read the real submission back from Tally.
  const sub = await tally(env, `/forms/${formId}/submissions/${submissionId}`);
  if (!sub || !sub.submission || !sub.submission.isCompleted) return ok({ ignored: 'submission_not_found' });
  const person = readPerson(sub);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(person.email)) return ok({ ignored: 'no_email' });

  const form = await tally(env, `/forms/${formId}`);
  const groupName = ((form && form.name) || `Tally ${formId}`).slice(0, 255);
  const gid = await groupId(env, groupName);
  if (!gid) return fail(502, 'group_failed'); // Tally retries

  const fields = { name: person.first };
  if (person.last) fields.last_name = person.last;
  if (person.phone) fields.phone = person.phone;
  const res = await mailerlite(env, '/subscribers', {
    method: 'POST',
    body: JSON.stringify({ email: person.email, fields, groups: [gid] }),
  });
  if (!res.ok) return fail(502, 'subscriber_failed');
  return ok({ added: true, group: groupName });
}
