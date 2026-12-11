/**
 * /api/me — a player's own sign-up, found by the table and the last 4 digits of
 * the phone number they signed up with. Send leaveWith to save what they want to
 * leave with (the coach sees it in the coach guide). Only ever returns the
 * player's own answers, plus how many seats are taken.
 */
import {
  json, readBody, tableFor, publicTable, db, tryKey, tooMany, miss, hit, signups, withPrep, savePrep, playerId,
} from '../../lib/isoTable.js';

export async function onRequest({ request, env }) {
  if (!['GET', 'POST'].includes(request.method)) return json({ error: 'method' }, 405);
  if (!env.TALLY_API_KEY) return json({ error: 'not_configured' }, 503);
  const b = await readBody(request);
  const slug = String(b.coach || '').toLowerCase();
  const last4 = String(b.last4 || '').replace(/\D/g, '');
  const t = await tableFor(env, request.url, slug);
  if (!t) return json({ error: 'no_table' }, 404);

  const DB = await db(env);
  const k = tryKey(request, 'p', slug);
  if (await tooMany(DB, k)) return json({ error: 'too_many' }, 429);
  if (last4.length !== 4) return json({ error: 'need_4_digits' }, 400);

  let players;
  try {
    players = await withPrep(DB, slug, await signups(env, t.form));
  } catch (_) {
    return json({ error: 'tally_unavailable' }, 502);
  }
  const p = players.find((x) => x.phone4 === last4);
  if (!p) {
    await miss(DB, k);
    return json({ error: 'not_found' }, 404);
  }
  await hit(DB, k);

  let leaveWith = p.leaveWith;
  if (request.method === 'POST' && typeof b.leaveWith === 'string') {
    if (!DB) return json({ error: 'not_configured' }, 503);
    leaveWith = b.leaveWith.trim().slice(0, 500);
    await savePrep(DB, slug, p.sid, leaveWith);
  }
  return json({
    table: publicTable(t),
    me: { id: await playerId(slug, p.sid), first: p.first, stage: p.stage, topics: p.topics, question: p.question, leaveWith },
    seats: players.length,
  });
}
