/**
 * POST /api/tally-webhook — Tally calls this when someone completes a form.
 *
 * It adds that person to MailerLite, in a group named after the form
 * (e.g. "ISO · Anis Benyoucef · Sat Dec 5"). Waitlist sign-ups go to "ISO · Waitlist"
 * instead, and a MailerLite automation on that group sends the welcome email. For seat forms it also fills the
 * person's iso_* fields from /claimaseat/coaches.json and (re)adds them to the
 * "ISO · Seat confirmed" group. One MailerLite automation on that group sends the
 * "Your Seat is Confirmed" email for every coach, using those fields.
 *
 * The request body is only used as a pointer: the submission itself is read back
 * from Tally's API with our own key, so a forged call can't add anyone. Only seat
 * forms on /claimaseat, the waitlist and the event sign-up forms below are handled.
 *
 * Waitlist sign-ups are also saved in the D1 waitlist table (binding DB), like the site's own form.
 *
 * Needs two Cloudflare secrets: TALLY_API_KEY and MAILERLITE_API_KEY.
 */

// Event sign-up forms (QR code at talks) that should also land in MailerLite.
const EVENT_FORMS = ['vXYkjd', '5XZMjd'];

// The site's "Join the waitlist" form. Joining WAITLIST_GROUP sends the welcome email.
const WAITLIST_FORM = 'Y5Ee75';
const WAITLIST_GROUP = 'ISO · Waitlist';
const IS_WAITLIST = /^\s*iso\s*[·•\-–—:|]?\s*waitlist\s*$/i;

const ID = /^[A-Za-z0-9]{4,16}$/;
const ok = (body) => new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
const fail = (status, error) => new Response(JSON.stringify({ error }), { status, headers: { 'content-type': 'application/json' } });

const CONFIRM_GROUP = 'ISO · Seat confirmed';
const ISO_FIELDS = ['iso_slug', 'iso_coach', 'iso_coach_first', 'iso_role', 'iso_when', 'iso_where', 'iso_table', 'iso_huddle'];

async function seatTables(env, requestUrl) {
  const res = await env.ASSETS.fetch(new URL('/claimaseat/coaches.json', requestUrl));
  if (!res.ok) return {};
  return ((await res.json()) || {}).tables || {};
}

// What the confirmation email shows. The email is from Anis, so his own table reads "my table".
function isoFields(t) {
  const mine = t.slug === 'anis';
  return {
    iso_slug: t.slug,
    iso_coach: t.name,
    iso_coach_first: t.first,
    iso_role: t.role,
    iso_when: `${t.day} · ${t.time}`,
    iso_where: `${t.area}, ${t.near}`,
    iso_table: mine ? 'my table' : `${t.first}'s table`,
    iso_huddle: mine ? 'me' : t.first,
  };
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
    if (!q) return '';
    const a = answers[q.id];
    return (Array.isArray(a) ? a.join(', ') : String(a)).trim();
  };
  const email = byType('INPUT_EMAIL').toLowerCase();
  const full = byType('INPUT_TEXT', (t) => /name/i.test(t));
  const phone = byType('INPUT_PHONE_NUMBER');
  const city = byType('MULTIPLE_CHOICE', (t) => /^city$/i.test(t.trim()));
  const [first, ...rest] = full.split(/\s+/).filter(Boolean);
  return { email, first: first || '', last: rest.join(' '), phone, city };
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

// MailerLite drops values for fields that don't exist, so make sure ours do.
async function ensureFields(env) {
  const res = await mailerlite(env, '/fields?limit=100');
  const have = new Set(res.ok ? ((await res.json()).data || []).map((f) => f.key) : []);
  for (const name of ISO_FIELDS) {
    if (!have.has(name)) await mailerlite(env, '/fields', { method: 'POST', body: JSON.stringify({ name, type: 'text' }) });
  }
}

async function groupId(env, name) {
  // The waitlist group may have been made by hand ("ISO Waitlist", "ISO - Waitlist"), so match it loosely.
  const loose = name === WAITLIST_GROUP;
  const res = await mailerlite(env, loose ? '/groups?limit=1000' : `/groups?limit=1000&filter[name]=${encodeURIComponent(name)}`);
  if (res.ok) {
    const found = ((await res.json()).data || []).find((g) => (loose ? IS_WAITLIST.test(g.name || '') : g.name === name));
    if (found) return found.id;
  }
  const made = await mailerlite(env, '/groups', { method: 'POST', body: JSON.stringify({ name }) });
  if (!made.ok) return null;
  return (await made.json()).data.id;
}

// Old Tally waitlist links still work, so save those sign-ups in the same D1 table as the site's
// own form (functions/api/waitlist.js). Answers are mapped to the site's values.
function tallyAnswer(sub, test) {
  const q = (sub.questions || []).find((q) => test(q.title || ''));
  if (!q) return null;
  const r = ((sub.submission && sub.submission.responses) || []).find((r) => r.questionId === q.id);
  if (!r || r.answer == null) return null;
  const a = Array.isArray(r.answer) ? r.answer.join(', ') : String(r.answer);
  return a.replace(/\s+/g, ' ').trim().slice(0, 1000) || null;
}
async function saveWaitlistRow(env, sub, person) {
  if (!env.DB) return;
  const as = (tallyAnswer(sub, (t) => /joining as/i.test(t)) || '').toLowerCase();
  const joining_as = /player\s*&\s*coach/.test(as) ? 'player_coach' : as.startsWith('coach') ? 'coach' : as.startsWith('partner') ? 'partner' : as.startsWith('player') ? 'player' : null;
  const path = tallyAnswer(sub, (t) => /in search of|pathway/i.test(t));
  const row = {
    email: person.email,
    first_name: (tallyAnswer(sub, (t) => /name/i.test(t)) || person.first || '').slice(0, 60),
    joining_as,
    city: tallyAnswer(sub, (t) => /^city$/i.test(t.trim())),
    heard_from: tallyAnswer(sub, (t) => /hear/i.test(t)),
    pathway: path ? path.split(':')[0].trim() : null,
    stage: tallyAnswer(sub, (t) => /where are you/i.test(t)),
    role_company: tallyAnswer(sub, (t) => /role/i.test(t)),
    linkedin: tallyAnswer(sub, (t) => /linkedin/i.test(t)),
    business_name: tallyAnswer(sub, (t) => /coffee shop|business/i.test(t)),
    business_area: tallyAnswer(sub, (t) => /neighborhood|address/i.test(t)),
    feedback: tallyAnswer(sub, (t) => /feedback/i.test(t)),
    source: 'tally',
  };
  if (!row.first_name) return;
  const cols = Object.keys(row);
  try {
    await env.DB.prepare(
      `INSERT INTO waitlist (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})
       ON CONFLICT(email) DO UPDATE SET ${cols
         .filter((c) => c !== 'email')
         .map((c) => `${c} = COALESCE(excluded.${c}, ${c})`)
         .join(', ')}, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now')`,
    )
      .bind(...cols.map((c) => row[c]))
      .run();
  } catch (_) {
    // the waitlist table is created by /api/waitlist; MailerLite still gets the sign-up
  }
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

  const tables = await seatTables(env, request.url);
  const table = tables[formId];
  const waitlist = formId === WAITLIST_FORM;
  if (!table && !waitlist && !EVENT_FORMS.includes(formId)) return ok({ ignored: 'form_not_handled' });

  // Read the real submission back from Tally.
  const sub = await tally(env, `/forms/${formId}/submissions/${submissionId}`);
  if (!sub || !sub.submission || !sub.submission.isCompleted) return ok({ ignored: 'submission_not_found' });
  const person = readPerson(sub);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(person.email)) return ok({ ignored: 'no_email' });

  if (waitlist) await saveWaitlistRow(env, sub, person);
  const form = waitlist ? null : await tally(env, `/forms/${formId}`);
  const groupName = waitlist ? WAITLIST_GROUP : ((form && form.name) || `Tally ${formId}`).slice(0, 255);
  const gid = await groupId(env, groupName);
  if (!gid) return fail(502, 'group_failed'); // Tally retries

  let fields = { name: person.first };
  if (person.last) fields.last_name = person.last;
  if (person.phone) fields.phone = person.phone;
  if (person.city) fields.city = person.city;
  if (table) {
    await ensureFields(env);
    fields = { ...fields, ...isoFields(table) };
  }
  const res = await mailerlite(env, '/subscribers', {
    method: 'POST',
    body: JSON.stringify({ email: person.email, fields, groups: [gid] }),
  });
  if (!res.ok) return fail(502, 'subscriber_failed');
  if (!table) return ok({ added: true, group: groupName });

  // Joining "ISO · Seat confirmed" is what sends the email. Take them out first so
  // a later claim (next round, another table) sends a fresh confirmation too.
  const subscriberId = ((await res.json()).data || {}).id;
  const cid = await groupId(env, CONFIRM_GROUP);
  if (!subscriberId || !cid) return fail(502, 'confirm_group_failed');
  await mailerlite(env, `/subscribers/${subscriberId}/groups/${cid}`, { method: 'DELETE' });
  const joined = await mailerlite(env, `/subscribers/${subscriberId}/groups/${cid}`, { method: 'POST' });
  if (!joined.ok) return fail(502, 'confirm_group_failed');
  return ok({ added: true, group: groupName, confirmed: table.slug });
}
