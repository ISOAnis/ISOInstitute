/**
 * /api/clock — the shared shot clock for a table.
 *   GET  ?coach=<slug>                    anyone at the table reads it
 *   POST {coach, pin, state}              the coach sets it from the coach guide
 * The state only holds segment labels (Tip-off, Q1…, Postgame), lengths, times and
 * an anonymous player id per quarter, never names.
 */
import { json, readBody, tableFor, db, tryKey, tooMany, miss, hit, coachPin, pinOk, readClock, cleanClock, writeClock } from '../../lib/isoTable.js';

export async function onRequest({ request, env }) {
  const b = await readBody(request);
  const slug = String(b.coach || '').toLowerCase();
  const t = await tableFor(env, request.url, slug);
  if (!t) return json({ error: 'no_table' }, 404);
  const DB = await db(env);
  if (!DB) return json({ error: 'not_configured' }, 503);

  if (request.method === 'GET') return json({ state: await readClock(DB, slug), now: Date.now() });
  if (request.method !== 'POST') return json({ error: 'method' }, 405);

  let want;
  try {
    want = await coachPin(env, t);
  } catch (_) {
    return json({ error: 'tally_unavailable' }, 502);
  }
  if (!want) return json({ error: 'pins_not_configured' }, 503);
  const k = tryKey(request, 'c', slug);
  if (await tooMany(DB, k)) return json({ error: 'too_many' }, 429);
  if (!pinOk(want, b.pin)) {
    await miss(DB, k);
    return json({ error: 'wrong_pin' }, 401);
  }
  await hit(DB, k);
  const state = cleanClock(b.state);
  if (!state) return json({ error: 'bad_state' }, 400);
  await writeClock(DB, slug, state);
  return json({ ok: true, state, now: Date.now() });
}
