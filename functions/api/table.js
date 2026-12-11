/**
 * /api/table?coach=<slug>&pin=<last 4 of the coach's phone>
 *
 * The coach guide's view of a table: who signed up (first name and last initial),
 * where they are, what they want to talk about, their question, what they want to
 * leave with, and the shared clock. Never phone numbers or emails.
 */
import {
  json, readBody, tableFor, publicTable, db, tryKey, tooMany, miss, hit, coachPin, pinOk,
  signups, withPrep, playerId, readClock,
} from '../../lib/isoTable.js';

export async function onRequest({ request, env }) {
  if (!['GET', 'POST'].includes(request.method)) return json({ error: 'method' }, 405);
  if (!env.TALLY_API_KEY) return json({ error: 'not_configured' }, 503);
  const b = await readBody(request);
  const slug = String(b.coach || '').toLowerCase();
  const t = await tableFor(env, request.url, slug);
  if (!t) return json({ error: 'no_table' }, 404);
  let want;
  try {
    want = await coachPin(env, t);
  } catch (_) {
    return json({ error: 'tally_unavailable' }, 502);
  }
  if (!want) return json({ error: 'pins_not_configured' }, 503);

  const DB = await db(env);
  const k = tryKey(request, 'c', slug);
  if (await tooMany(DB, k)) return json({ error: 'too_many' }, 429);
  if (!pinOk(want, b.pin)) {
    await miss(DB, k);
    return json({ error: 'wrong_pin' }, 401);
  }
  await hit(DB, k);

  let players;
  try {
    players = await withPrep(DB, slug, await signups(env, t.form));
  } catch (_) {
    return json({ error: 'tally_unavailable' }, 502);
  }
  const out = await Promise.all(
    players.map(async (p) => ({
      id: await playerId(slug, p.sid),
      first: p.first, initial: p.initial, stage: p.stage, topics: p.topics, question: p.question, leaveWith: p.leaveWith,
    })),
  );
  return json({ table: publicTable(t), players: out, clock: await readClock(DB, slug), now: Date.now() });
}
