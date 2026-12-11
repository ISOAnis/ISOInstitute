/**
 * /api/checkin — checking in at the table.
 *   POST {coach, last4, code}   a player checks in with the code their coach reads out
 *   POST {coach, pin}           the coach guide: the table's code and who's checked in
 * The code is its own 4 digits per table, never the coach's PIN.
 */
import {
  json, readBody, tableFor, db, tryKey, tooMany, miss, hit, coachPin, pinOk, findPlayer, playerId,
  checkinCode, hereMap, markHere, sameCode,
} from '../../lib/isoTable.js';

export async function onRequest({ request, env }) {
  if (request.method !== 'POST') return json({ error: 'method' }, 405);
  const b = await readBody(request);

  // the coach guide
  if (b.pin != null) {
    const slug = String(b.coach || '').toLowerCase();
    const t = await tableFor(env, request.url, slug);
    if (!t) return json({ error: 'no_table' }, 404);
    const DB = await db(env);
    if (!DB) return json({ error: 'not_configured' }, 503);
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
    const here = await hereMap(DB, slug);
    const ids = await Promise.all([...here.keys()].map((sid) => playerId(slug, sid)));
    return json({ code: await checkinCode(DB, slug, want), here: ids });
  }

  // a player
  if (!env.TALLY_API_KEY) return json({ error: 'not_configured' }, 503);
  const f = await findPlayer(env, request, b);
  if (f.res) return f.res;
  const { t, DB, slug, p } = f;
  if (!DB) return json({ error: 'not_configured' }, 503);
  const k = tryKey(request, 'k', slug);
  if (await tooMany(DB, k)) return json({ error: 'too_many' }, 429);
  let want;
  try {
    want = await coachPin(env, t);
  } catch (_) {
    want = '';
  }
  if (!sameCode(await checkinCode(DB, slug, want), String(b.code || '').replace(/\D/g, ''))) {
    await miss(DB, k);
    return json({ error: 'wrong_code' }, 401);
  }
  await hit(DB, k);
  return json({ here: await markHere(DB, slug, p.sid) });
}
