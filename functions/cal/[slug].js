/**
 * GET /cal/<coach> — sends people to a ready-made Google Calendar event for that
 * coach's ISO. The confirmation email links here with its {$iso_slug} field, so
 * the email itself only needs one short merge tag in the URL.
 */
export async function onRequestGet({ params, env, request }) {
  const slug = String(params.slug || '').toLowerCase();
  const res = await env.ASSETS.fetch(new URL('/claimaseat/coaches.json', request.url));
  const tables = res.ok ? ((await res.json()) || {}).tables || {} : {};
  const t = Object.values(tables).find((x) => x.slug === slug);
  return Response.redirect(t ? t.google : new URL('/claimaseat/', request.url).toString(), 302);
}
