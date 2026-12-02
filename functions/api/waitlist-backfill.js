/**
 * GET /api/waitlist-backfill — one-time: adds the people imported from the old Tally waitlist
 * (rows with source = 'tally' in D1) to the MailerLite group ISO Waitlist, so the welcome
 * automation sends them the email. It runs once ever: a flag in D1 stops any repeat, so opening
 * the link twice (or anyone else opening it) does nothing more. Delete this file after it has run.
 */

const IS_WAITLIST = /^\s*iso\s*[·•\-–—:|]?\s*waitlist\s*$/i;
// Typo addresses from the Tally form that would only bounce.
const SKIP = new Set(['awabelmahi08@gmail.co', 'ram.abu.2007@gmail.con', 'aneesb237@gmail.com']);

const json = (status, body) =>
  new Response(JSON.stringify(body, null, 1), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

export async function onRequestGet({ env }) {
  if (!env.DB || !env.MAILERLITE_API_KEY) return json(503, { error: 'not_configured' });
  const db = env.DB;
  await db.prepare('CREATE TABLE IF NOT EXISTS site_jobs (name TEXT PRIMARY KEY, done_at TEXT)').run();
  // claim the job first so two quick clicks can't both run it
  const claim = await db
    .prepare("INSERT OR IGNORE INTO site_jobs (name, done_at) VALUES ('tally_welcome_backfill', strftime('%Y-%m-%dT%H:%M:%SZ','now'))")
    .run();
  if (!claim.meta || claim.meta.changes !== 1) return json(200, { already_done: true });

  const ml = (path, init = {}) =>
    fetch(`https://connect.mailerlite.com/api${path}`, {
      ...init,
      headers: { Authorization: `Bearer ${env.MAILERLITE_API_KEY}`, 'Content-Type': 'application/json', Accept: 'application/json' },
    });
  const groups = await ml('/groups?limit=1000');
  const gid = groups.ok ? (((await groups.json()).data || []).find((g) => IS_WAITLIST.test(g.name || '')) || {}).id : null;
  if (!gid) {
    await db.prepare("DELETE FROM site_jobs WHERE name = 'tally_welcome_backfill'").run();
    return json(502, { error: 'no ISO Waitlist group found in MailerLite' });
  }

  const { results } = await db.prepare("SELECT email, first_name, city FROM waitlist WHERE source = 'tally' ORDER BY created_at DESC").all();
  const added = [];
  const failed = [];
  for (const r of results || []) {
    if (SKIP.has(r.email)) continue;
    const fields = { name: r.first_name };
    if (r.city) fields.city = r.city;
    const res = await ml('/subscribers', { method: 'POST', body: JSON.stringify({ email: r.email, fields, groups: [gid] }) });
    (res.ok ? added : failed).push(res.ok ? r.first_name : `${r.first_name} (${res.status})`);
  }
  return json(200, { added: added.length, failed, names: added });
}
