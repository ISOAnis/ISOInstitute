/**
 * /api/resume — a player's resume PDF for their coach.
 *   PUT    ?coach=<slug>&last4=<1234>&name=<file name>   body: the PDF   (player attaches or replaces)
 *   DELETE ?coach=<slug>&last4=<1234>                                     (player removes it)
 *   GET    ?t=<link token>                                                (coach opens it; links come
 *                                                                          from /api/table and last a day)
 * PDFs only, under 2 MB, deleted 7 days after the ISO.
 */
import {
  json, findPlayer, db, sweepResumes, saveResume, dropResume, resumeByToken, cleanFileName, RESUME_MAX,
} from '../../lib/isoTable.js';

function page(msg, status) {
  return new Response(
    `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Resume</title><body style="background:#161618;color:#f2eee8;font:600 17px/1.5 system-ui,sans-serif;padding:40px 24px;text-align:center">${msg}</body>`,
    { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } },
  );
}

export async function onRequest({ request, env }) {
  const url = new URL(request.url);
  const q = Object.fromEntries(url.searchParams);

  if (request.method === 'GET') {
    const DB = await db(env);
    const r = await resumeByToken(DB, q.t);
    if (!r) return page('This resume link expired or was removed.<br>Go back to the coach guide and tap the resume again.', 404);
    const name = r.name || 'resume.pdf';
    const ascii = name.replace(/[^A-Za-z0-9._ -]/g, '_');
    return new Response(new Uint8Array(r.data), {
      headers: {
        'content-type': 'application/pdf',
        'content-disposition': `inline; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`,
        'cache-control': 'private, no-store',
        'x-content-type-options': 'nosniff',
        'referrer-policy': 'no-referrer',
        'x-robots-tag': 'noindex',
      },
    });
  }

  if (!['PUT', 'DELETE'].includes(request.method)) return json({ error: 'method' }, 405);
  if (!env.TALLY_API_KEY) return json({ error: 'not_configured' }, 503);
  const f = await findPlayer(env, request, q);
  if (f.res) return f.res;
  const { t, DB, slug, p } = f;
  if (!DB) return json({ error: 'not_configured' }, 503);
  await sweepResumes(DB);

  if (request.method === 'DELETE') {
    await dropResume(DB, slug, p.sid);
    return json({ resume: null });
  }

  if (+(request.headers.get('content-length') || 0) > RESUME_MAX) return json({ error: 'too_big' }, 413);
  const buf = await request.arrayBuffer();
  if (buf.byteLength > RESUME_MAX) return json({ error: 'too_big' }, 413);
  const head = new TextDecoder().decode(new Uint8Array(buf.slice(0, 1024)));
  if (buf.byteLength < 100 || !head.includes('%PDF-')) return json({ error: 'not_pdf' }, 415);
  const name = cleanFileName(q.name);
  await saveResume(DB, t, p.sid, name, buf);
  return json({ resume: { name, size: buf.byteLength } });
}
