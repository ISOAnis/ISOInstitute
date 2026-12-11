/**
 * /api/me — a player's own sign-up, found by the table and the last 4 digits of
 * the phone number they signed up with. Send leaveWith to save what they want to
 * leave with (the coach sees it in the coach guide). Only ever returns the
 * player's own answers, whether they attached a resume, and how many seats are taken.
 */
import { json, readBody, publicTable, findPlayer, savePrep, playerId, resumeMeta, hereMap } from '../../lib/isoTable.js';

export async function onRequest({ request, env }) {
  if (!['GET', 'POST'].includes(request.method)) return json({ error: 'method' }, 405);
  if (!env.TALLY_API_KEY) return json({ error: 'not_configured' }, 503);
  const b = await readBody(request);
  const f = await findPlayer(env, request, b);
  if (f.res) return f.res;
  const { t, DB, slug, p, players } = f;

  let leaveWith = p.leaveWith;
  if (request.method === 'POST' && typeof b.leaveWith === 'string') {
    if (!DB) return json({ error: 'not_configured' }, 503);
    leaveWith = b.leaveWith.trim().slice(0, 500);
    await savePrep(DB, slug, p.sid, leaveWith);
  }
  const resume = (await resumeMeta(DB, slug)).get(p.sid) || null;
  const here = (await hereMap(DB, slug)).get(p.sid) || null;
  return json({
    table: publicTable(t),
    me: { id: await playerId(slug, p.sid), first: p.first, stage: p.stage, topics: p.topics, question: p.question, leaveWith, resume, here },
    seats: players.length,
  });
}
