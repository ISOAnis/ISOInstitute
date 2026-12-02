/**
 * POST /api/waitlist — the site's own waitlist form (replaces the Tally form).
 *
 * Saves the sign-up in the D1 database bound as DB (table `waitlist`, one row per email;
 * signing up again updates the row), then adds the person to the MailerLite group
 * "ISO · Waitlist", whose automation sends the welcome email.
 *
 * Needs the D1 binding DB. MAILERLITE_API_KEY is optional: without it the sign-up is still
 * saved, just not emailed.
 */

const WAITLIST_GROUP = 'ISO · Waitlist';
const IS_WAITLIST = /^\s*iso\s*[·•\-–—:|]?\s*waitlist\s*$/i;

// Allowed answers. Anything else is dropped, so the table only ever holds these values.
const ROLES = ['player', 'coach', 'partner', 'player_coach'];
const CITIES = ['NYC', 'Denver', 'Other'];
const HEARD = ['Instagram', 'LinkedIn', 'TikTok', 'A friend', 'NSBE', 'SHPE', 'An event', 'Other'];
const PATHWAYS = ['Builder', 'Founder', 'Healer', 'Reformer', 'Warrior', 'Seeker', 'Not sure yet'];
const STAGES = ['High school', 'College', 'Recent grad', 'Working professional', 'Switching careers'];

const SCHEMA = `CREATE TABLE IF NOT EXISTS waitlist (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  first_name TEXT NOT NULL,
  joining_as TEXT,
  city TEXT,
  heard_from TEXT,
  pathway TEXT,
  stage TEXT,
  role_company TEXT,
  linkedin TEXT,
  business_name TEXT,
  business_area TEXT,
  feedback TEXT,
  source TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  updated_at TEXT
)`;

let schemaReady = false;

const json = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

const clean = (v, max) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
const pick = (v, list) => (list.includes(v) ? v : null);
const EMAIL = /^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$/;

async function toMailerLite(env, p) {
  if (!env.MAILERLITE_API_KEY) return;
  const ml = (path, init = {}) =>
    fetch(`https://connect.mailerlite.com/api${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${env.MAILERLITE_API_KEY}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
    });
  let gid = null;
  // Any group named like "ISO Waitlist", "ISO · Waitlist" or "ISO - Waitlist" counts, so a group made by hand works too.
  const found = await ml('/groups?limit=1000');
  if (found.ok) gid = (((await found.json()).data || []).find((g) => IS_WAITLIST.test(g.name || '')) || {}).id || null;
  if (!gid) {
    const made = await ml('/groups', { method: 'POST', body: JSON.stringify({ name: WAITLIST_GROUP }) });
    if (made.ok) gid = (await made.json()).data.id;
  }
  if (!gid) return;
  const fields = { name: p.first_name };
  if (p.city) fields.city = p.city;
  await ml('/subscribers', { method: 'POST', body: JSON.stringify({ email: p.email, fields, groups: [gid] }) });
}

export async function onRequestPost({ request, env, waitUntil }) {
  if (!env.DB) return json(503, { error: 'not_configured' });

  let b;
  try {
    b = await request.json();
  } catch (_) {
    return json(400, { error: 'bad_json' });
  }

  // Bots fill the hidden field or submit instantly. Those are still saved (so a real person
  // caught by mistake is never lost) but marked "suspect" and not emailed.
  const ms = Number(b.elapsed);
  const trap = clean(b.website, 200);
  const why = trap ? 'trap' : !(ms >= 1000) ? `fast ${Number.isFinite(ms) ? Math.round(ms) : 'na'}ms` : '';
  const suspect = !!why;

  const p = {
    email: clean(b.email, 200).toLowerCase(),
    first_name: clean(b.first_name, 60),
    joining_as: pick(b.joining_as, ROLES),
    // "Other" stores the city they typed, so the column always holds a real place
    city: b.city === 'Other' ? clean(b.city_other, 80) || 'Other' : pick(b.city, CITIES),
    heard_from: pick(b.heard_from, HEARD),
    pathway: pick(b.pathway, PATHWAYS),
    stage: pick(b.stage, STAGES),
    role_company: clean(b.role_company, 160) || null,
    linkedin: clean(b.linkedin, 200) || null,
    business_name: clean(b.business_name, 120) || null,
    business_area: clean(b.business_area, 160) || null,
    feedback: clean(b.feedback, 1000) || null,
    source: (suspect ? `suspect (${why}) ` : '') + (clean(b.source, 90) || 'site'),
  };
  if (!EMAIL.test(p.email)) return json(400, { error: 'email' });
  if (!p.first_name) return json(400, { error: 'first_name' });
  if (!p.joining_as) return json(400, { error: 'joining_as' });

  try {
    if (!schemaReady) {
      await env.DB.prepare(SCHEMA).run();
      schemaReady = true;
    }
    const cols = Object.keys(p);
    await env.DB.prepare(
      `INSERT INTO waitlist (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})
       ON CONFLICT(email) DO UPDATE SET ${cols
         .filter((c) => c !== 'email')
         .map((c) => `${c} = COALESCE(excluded.${c}, ${c})`)
         .join(', ')}, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now')`,
    )
      .bind(...cols.map((c) => p[c]))
      .run();
  } catch (e) {
    return json(500, { error: 'save_failed' });
  }

  if (suspect) return json(200, { ok: true });

  // The welcome email shouldn't hold up the response.
  const mail = toMailerLite(env, p).catch(() => {});
  if (typeof waitUntil === 'function') waitUntil(mail);
  else await mail;

  return json(200, { ok: true });
}

/**
 * GET /api/waitlist — a health check with no personal data: is the database connected and
 * set up, is the MailerLite key there, and which group sign-ups go to.
 */
export async function onRequestGet({ env }) {
  const out = { database: !!env.DB, table: false, latest_signup: null, mailerlite_key: !!env.MAILERLITE_API_KEY, mailerlite_group: null };
  if (env.DB) {
    try {
      const row = await env.DB.prepare('SELECT MAX(created_at) AS latest FROM waitlist').first();
      out.table = true;
      out.latest_signup = (row && row.latest) || null;
    } catch (_) {}
  }
  if (env.MAILERLITE_API_KEY) {
    try {
      const res = await fetch('https://connect.mailerlite.com/api/groups?limit=1000', {
        headers: { Authorization: `Bearer ${env.MAILERLITE_API_KEY}`, Accept: 'application/json' },
      });
      out.mailerlite_status = res.status;
      if (res.ok) out.mailerlite_group = (((await res.json()).data || []).find((g) => IS_WAITLIST.test(g.name || '')) || {}).name || null;
    } catch (_) {}
  }
  return json(200, out);
}
