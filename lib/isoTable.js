/**
 * Shared helpers for the table endpoints (/api/table, /api/me, /api/clock).
 *
 * - Tables come from /claimaseat/coaches.json (keyed by Tally form id), the same
 *   file the confirmation emails use, so adding a coach there is all it takes.
 * - Sign-ups are read from Tally on the server with TALLY_API_KEY. Only first
 *   names, last initials and what players wrote about the ISO ever leave here:
 *   never phone numbers or emails.
 * - A coach's PIN is the last 4 digits of the phone they gave on the Coach Interest
 *   form (Tally, COACH_FORM below), matched by the full name in coaches.json. The
 *   optional COACH_PINS variable ("dominic:1234,…" or JSON) overrides it per coach.
 * - The D1 database bound as DB keeps the shared clock, what players want to
 *   leave with and their resume PDFs (added from the Game Plan), and a count of
 *   wrong PIN tries. Resumes delete themselves 7 days after the ISO ("at" in
 *   coaches.json); coaches open them through links that expire after a day.
 */

export function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

export async function readBody(request) {
  if (request.method === 'GET') return Object.fromEntries(new URL(request.url).searchParams);
  try {
    return (await request.json()) || {};
  } catch (_) {
    return {};
  }
}

export async function tableFor(env, requestUrl, slug) {
  if (!slug || !/^[a-z0-9-]{1,40}$/.test(slug)) return null;
  const res = await env.ASSETS.fetch(new URL('/claimaseat/coaches.json', requestUrl));
  if (!res.ok) return null;
  const tables = ((await res.json()) || {}).tables || {};
  for (const [form, t] of Object.entries(tables)) if (t.slug === slug) return { form, ...t };
  return null;
}

export const publicTable = (t) => ({
  slug: t.slug, name: t.name, first: t.first, role: t.role, day: t.day, time: t.time, area: t.area, near: t.near,
});

// ---- storage ---------------------------------------------------------------
const SCHEMA = [
  'CREATE TABLE IF NOT EXISTS iso_clock (coach TEXT PRIMARY KEY, state TEXT NOT NULL, updated_at INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS iso_prep (coach TEXT NOT NULL, sid TEXT NOT NULL, leave_with TEXT, updated_at INTEGER NOT NULL, PRIMARY KEY (coach, sid))',
  'CREATE TABLE IF NOT EXISTS iso_tries (k TEXT PRIMARY KEY, n INTEGER NOT NULL, t INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS iso_resume (coach TEXT NOT NULL, sid TEXT NOT NULL, name TEXT NOT NULL, size INTEGER NOT NULL, data BLOB NOT NULL, uploaded_at INTEGER NOT NULL, expires_at INTEGER NOT NULL, PRIMARY KEY (coach, sid))',
  'CREATE TABLE IF NOT EXISTS iso_rtok (tok TEXT PRIMARY KEY, coach TEXT NOT NULL, sid TEXT NOT NULL, exp INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS iso_code (coach TEXT PRIMARY KEY, code TEXT NOT NULL, created_at INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS iso_here (coach TEXT NOT NULL, sid TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (coach, sid))',
];
let ready = false;
export async function db(env) {
  if (!env.DB) return null;
  if (!ready) {
    await env.DB.batch(SCHEMA.map((s) => env.DB.prepare(s)));
    ready = true;
  }
  return env.DB;
}

// ---- wrong-guess limit: 8 misses per 15 minutes, per table and device -------
const WINDOW = 15 * 60 * 1000;
const MAX_TRIES = 8;
export const tryKey = (request, kind, slug) => `${kind}:${slug}:${request.headers.get('CF-Connecting-IP') || '-'}`;

export async function tooMany(DB, k) {
  if (!DB) return false;
  const r = await DB.prepare('SELECT n, t FROM iso_tries WHERE k = ?').bind(k).first();
  return !!r && Date.now() - r.t < WINDOW && r.n >= MAX_TRIES;
}
export async function miss(DB, k) {
  if (!DB) return;
  const now = Date.now();
  const r = await DB.prepare('SELECT n, t FROM iso_tries WHERE k = ?').bind(k).first();
  const fresh = r && now - r.t < WINDOW;
  await DB.prepare('INSERT INTO iso_tries (k, n, t) VALUES (?, ?, ?) ON CONFLICT(k) DO UPDATE SET n = excluded.n, t = excluded.t')
    .bind(k, fresh ? r.n + 1 : 1, fresh ? r.t : now)
    .run();
}
export async function hit(DB, k) {
  if (DB) await DB.prepare('DELETE FROM iso_tries WHERE k = ?').bind(k).run();
}

// ---- coach PINs --------------------------------------------------------------
const COACH_FORM = 'WJRNRv'; // ISO Coach Interest · NYC
const norm = (x) => String(x || '').toLowerCase().replace(/[^a-z]/g, '');

function overrides(env) {
  const raw = String(env.COACH_PINS || '').trim();
  if (!raw) return {};
  try {
    const o = JSON.parse(raw);
    if (o && typeof o === 'object') return o;
  } catch (_) {
    /* fall through to "slug:1234,slug:5678" */
  }
  const o = {};
  for (const part of raw.split(/[,\n;]/)) {
    const [k, v] = part.split(/[:=]/).map((x) => (x || '').trim());
    if (k && v) o[k] = v;
  }
  return o;
}

// name -> last 4, read from the Coach Interest form, kept for 10 minutes.
let coachCache = { at: 0, map: null };
async function coachPhones(env) {
  if (coachCache.map && Date.now() - coachCache.at < 10 * 60 * 1000) return coachCache.map;
  const res = await fetch(`https://api.tally.so/forms/${env.COACH_FORM || COACH_FORM}/submissions?filter=completed&limit=200`, {
    headers: { Authorization: `Bearer ${env.TALLY_API_KEY}` },
  });
  if (!res.ok) throw new Error(`tally_${res.status}`);
  const data = await res.json();
  const qs = data.questions || [];
  const qName = qs.find((q) => q.type === 'INPUT_TEXT' && /name/i.test(String(q.title || q.label || '')));
  const qPhone = qs.find((q) => q.type === 'INPUT_PHONE_NUMBER');
  const map = {};
  const subs = (data.submissions || []).slice()
    .sort((a, b) => String(a.submittedAt || '').localeCompare(String(b.submittedAt || ''))); // newest wins
  for (const s of subs) {
    const a = {};
    for (const r of s.responses || []) a[r.questionId] = r.answer;
    const name = norm(qName && a[qName.id]);
    const four = String((qPhone && a[qPhone.id]) || '').replace(/\D/g, '').slice(-4);
    if (name && four.length === 4) map[name] = four;
  }
  coachCache = { at: Date.now(), map };
  return map;
}

// The PIN for a table, or '' if there is none (throws if Tally can't be reached).
export async function coachPin(env, t) {
  const o = overrides(env);
  if (o[t.slug]) return String(o[t.slug]);
  return (await coachPhones(env))[norm(t.name)] || '';
}

export function pinOk(want, pin) {
  want = String(want || '');
  const got = String(pin || '');
  if (!/^\d{4}$/.test(got) || !/^\d{4}$/.test(want)) return false;
  let d = 0;
  for (let i = 0; i < 4; i++) d |= want.charCodeAt(i) ^ got.charCodeAt(i);
  return d === 0;
}

// ---- sign-ups ----------------------------------------------------------------
export async function playerId(slug, sid) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`iso:${slug}:${sid}`));
  return [...new Uint8Array(b)].slice(0, 6).map((x) => x.toString(16).padStart(2, '0')).join('');
}

const clip = (s, n) => String(s || '').trim().slice(0, n);

export function parseSignups(data) {
  const qs = data.questions || [];
  const title = (q) => String(q.title || q.label || '');
  const find = (test, types) => qs.find((q) => (!types || types.includes(q.type)) && test(title(q)));
  const qName = find((t) => /name/i.test(t), ['INPUT_TEXT']);
  const qPhone = qs.find((q) => q.type === 'INPUT_PHONE_NUMBER');
  const qStage = find((t) => /where are you/i.test(t));
  const qTopics = find((t) => /talk about/i.test(t));
  const qLeave = find((t) => /leave with/i.test(t));
  const qQuestion = find((t) => /question/i.test(t) && !/leave with/i.test(t), ['TEXTAREA', 'INPUT_TEXT']);

  return (data.submissions || [])
    .filter((s) => s.isCompleted !== false)
    .sort((a, b) => String(a.submittedAt || '').localeCompare(String(b.submittedAt || '')))
    .map((s) => {
      const a = {};
      for (const r of s.responses || []) a[r.questionId] = r.answer;
      const val = (q) => (q && a[q.id] != null ? a[q.id] : null);
      const text = (q) => {
        const v = val(q);
        return v == null ? '' : Array.isArray(v) ? v.join(', ') : String(v);
      };
      const list = (q) => {
        const v = val(q);
        return v == null ? [] : (Array.isArray(v) ? v : [v]).map((x) => clip(x, 40)).filter(Boolean);
      };
      const [first, ...rest] = text(qName).trim().split(/\s+/).filter(Boolean);
      const last = rest.length ? rest[rest.length - 1] : '';
      return {
        sid: String(s.id),
        first: clip(first || 'Player', 30),
        initial: last ? last[0].toUpperCase() + '.' : '',
        phone4: text(qPhone).replace(/\D/g, '').slice(-4),
        stage: clip(text(qStage), 40),
        topics: list(qTopics).slice(0, 6),
        question: clip(text(qQuestion), 600),
        leaveWith: clip(text(qLeave), 500),
      };
    });
}

export async function signups(env, form) {
  const res = await fetch(`https://api.tally.so/forms/${form}/submissions?filter=completed&limit=50`, {
    headers: { Authorization: `Bearer ${env.TALLY_API_KEY}` },
  });
  if (!res.ok) throw new Error(`tally_${res.status}`);
  return parseSignups(await res.json());
}

// What players added in the Game Plan wins over the sign-up form.
export async function withPrep(DB, slug, players) {
  if (!DB || !players.length) return players;
  const { results } = await DB.prepare('SELECT sid, leave_with FROM iso_prep WHERE coach = ?').bind(slug).all();
  const prep = new Map((results || []).map((r) => [r.sid, r.leave_with]));
  return players.map((p) => (prep.get(p.sid) ? { ...p, leaveWith: prep.get(p.sid) } : p));
}

export async function savePrep(DB, slug, sid, leaveWith) {
  await DB.prepare(
    'INSERT INTO iso_prep (coach, sid, leave_with, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(coach, sid) DO UPDATE SET leave_with = excluded.leave_with, updated_at = excluded.updated_at',
  )
    .bind(slug, sid, clip(leaveWith, 500), Date.now())
    .run();
}

// ---- clock -------------------------------------------------------------------
export async function readClock(DB, slug) {
  if (!DB) return null;
  const r = await DB.prepare('SELECT state FROM iso_clock WHERE coach = ?').bind(slug).first();
  if (!r) return null;
  try {
    return JSON.parse(r.state);
  } catch (_) {
    return null;
  }
}

const num = (v, lo, hi, d = 0) => (Number.isFinite(+v) ? Math.min(hi, Math.max(lo, Math.round(+v))) : d);

// Keep only what the clock needs, so nothing else can be stored through it.
export function cleanClock(s) {
  if (!s || typeof s !== 'object' || !Array.isArray(s.segs)) return null;
  const segs = s.segs.slice(0, 8).map((g) => ({
    k: ['tip', 'q', 'post'].includes(g && g.k) ? g.k : 'q',
    label: clip(g && g.label, 24),
    dur: num(g && g.dur, 60000, 3 * 3600000, 600000),
    who: /^[0-9a-f]{12}$/.test(g && g.who) ? g.who : undefined,
  }));
  const now = Date.now();
  return {
    v: 1,
    segs,
    i: num(s.i, -2, segs.length - 1, -1),
    start: num(s.start, 0, now + 60000, 0),
    paused: num(s.paused, 0, 6 * 3600000, 0),
    pausedAt: num(s.pausedAt, 0, now + 60000, 0),
  };
}

export async function writeClock(DB, slug, state) {
  await DB.prepare(
    'INSERT INTO iso_clock (coach, state, updated_at) VALUES (?, ?, ?) ON CONFLICT(coach) DO UPDATE SET state = excluded.state, updated_at = excluded.updated_at',
  )
    .bind(slug, JSON.stringify(state), Date.now())
    .run();
}

// ---- a player finding their own sign-up (last 4 of their phone) --------------
// Returns {t, DB, slug, p, players}, or {res} with the error response to send.
export async function findPlayer(env, request, b) {
  const slug = String(b.coach || '').toLowerCase();
  const last4 = String(b.last4 || '').replace(/\D/g, '');
  const t = await tableFor(env, request.url, slug);
  if (!t) return { res: json({ error: 'no_table' }, 404) };
  const DB = await db(env);
  const k = tryKey(request, 'p', slug);
  if (await tooMany(DB, k)) return { res: json({ error: 'too_many' }, 429) };
  if (last4.length !== 4) return { res: json({ error: 'need_4_digits' }, 400) };
  let players;
  try {
    players = await withPrep(DB, slug, await signups(env, t.form));
  } catch (_) {
    return { res: json({ error: 'tally_unavailable' }, 502) };
  }
  const p = players.find((x) => x.phone4 === last4);
  if (!p) {
    await miss(DB, k);
    return { res: json({ error: 'not_found' }, 404) };
  }
  await hit(DB, k);
  return { t, DB, slug, p, players };
}

// ---- resumes -------------------------------------------------------------------
export const RESUME_MAX = 1900000; // D1 holds up to 2 MB per value
const DAY = 24 * 60 * 60 * 1000;
const TOKEN_LIFE = DAY;

export function cleanFileName(n) {
  let x = String(n || '').split(/[\\/]/).pop().replace(/[\u0000-\u001f"<>]/g, '').trim().slice(0, 80);
  if (!x) x = 'resume.pdf';
  if (!/\.pdf$/i.test(x)) x += '.pdf';
  return x;
}

export function resumeExpiry(t) {
  const at = Date.parse(t.at || '');
  return Number.isNaN(at) ? Date.now() + 21 * DAY : Math.max(at, Date.now()) + 7 * DAY;
}

export async function sweepResumes(DB) {
  if (!DB) return;
  const n = Date.now();
  await DB.batch([
    DB.prepare('DELETE FROM iso_resume WHERE expires_at < ?').bind(n),
    DB.prepare('DELETE FROM iso_rtok WHERE exp < ?').bind(n),
  ]);
}

export async function resumeMeta(DB, slug) {
  if (!DB) return new Map();
  const { results } = await DB.prepare('SELECT sid, name, size FROM iso_resume WHERE coach = ? AND expires_at >= ?').bind(slug, Date.now()).all();
  return new Map((results || []).map((r) => [r.sid, { name: r.name, size: r.size }]));
}

export async function saveResume(DB, t, sid, name, buf) {
  await DB.prepare(
    'INSERT INTO iso_resume (coach, sid, name, size, data, uploaded_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(coach, sid) DO UPDATE SET name = excluded.name, size = excluded.size, data = excluded.data, uploaded_at = excluded.uploaded_at, expires_at = excluded.expires_at',
  )
    .bind(t.slug, sid, name, buf.byteLength, buf, Date.now(), resumeExpiry(t))
    .run();
}

export async function dropResume(DB, slug, sid) {
  await DB.batch([
    DB.prepare('DELETE FROM iso_resume WHERE coach = ? AND sid = ?').bind(slug, sid),
    DB.prepare('DELETE FROM iso_rtok WHERE coach = ? AND sid = ?').bind(slug, sid),
  ]);
}

// A link the coach can open in any browser tab, good for a day.
export async function resumeToken(DB, slug, sid) {
  const tok = [...crypto.getRandomValues(new Uint8Array(24))].map((x) => x.toString(16).padStart(2, '0')).join('');
  await DB.prepare('INSERT INTO iso_rtok (tok, coach, sid, exp) VALUES (?, ?, ?, ?)').bind(tok, slug, sid, Date.now() + TOKEN_LIFE).run();
  return tok;
}

export async function resumeByToken(DB, tok) {
  if (!DB || !/^[a-f0-9]{48}$/.test(tok || '')) return null;
  const n = Date.now();
  return DB.prepare(
    'SELECT r.name, r.data FROM iso_rtok k JOIN iso_resume r ON r.coach = k.coach AND r.sid = k.sid WHERE k.tok = ? AND k.exp >= ? AND r.expires_at >= ?',
  )
    .bind(tok, n, n)
    .first();
}

// ---- check-in at the table ---------------------------------------------------------
// Each table has its own 4-digit code, shown only in the coach guide. The coach reads
// it out at Tip-off; a player who enters it is marked as there (the attendance record
// points will count later). It is never the coach's PIN.
export async function checkinCode(DB, slug, avoid) {
  const r = await DB.prepare('SELECT code FROM iso_code WHERE coach = ?').bind(slug).first();
  if (r && r.code !== avoid) return r.code;
  let code;
  do code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 10000).padStart(4, '0');
  while (code === avoid);
  await DB.prepare('INSERT INTO iso_code (coach, code, created_at) VALUES (?, ?, ?) ON CONFLICT(coach) DO UPDATE SET code = excluded.code, created_at = excluded.created_at')
    .bind(slug, code, Date.now())
    .run();
  return code;
}

export async function hereMap(DB, slug) {
  if (!DB) return new Map();
  const { results } = await DB.prepare('SELECT sid, at FROM iso_here WHERE coach = ?').bind(slug).all();
  return new Map((results || []).map((r) => [r.sid, r.at]));
}

export async function markHere(DB, slug, sid) {
  const at = Date.now();
  await DB.prepare('INSERT INTO iso_here (coach, sid, at) VALUES (?, ?, ?) ON CONFLICT(coach, sid) DO NOTHING').bind(slug, sid, at).run();
  const r = await DB.prepare('SELECT at FROM iso_here WHERE coach = ? AND sid = ?').bind(slug, sid).first();
  return r ? r.at : at;
}

export function sameCode(a, b) {
  a = String(a || '');
  b = String(b || '');
  if (!/^\d{4}$/.test(a) || !/^\d{4}$/.test(b)) return false;
  let d = 0;
  for (let i = 0; i < 4; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
