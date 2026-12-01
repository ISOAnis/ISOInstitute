/**
 * GET /api/seats — how many seats are taken at each table on /claimaseat.
 *
 * Runs on Cloudflare Pages. It asks Tally how many completed sign-ups each seat
 * form has, so the page can show "2 left" or "Full" on its own. The Tally key
 * stays here on the server (Cloudflare env var TALLY_API_KEY), never in the page.
 *
 * Only the forms linked from /claimaseat are counted, and only counts are
 * returned, never names or answers. Results are cached for 30 seconds.
 */
const CACHE_SECONDS = 30;

function json(body, status, cacheControl) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': cacheControl },
  });
}

// The seat forms are the `form:"https://tally.so/r/<id>"` entries in the claim
// page's table list, so adding a coach there is all it takes. Other Tally links
// on the page (like the waitlist) are not counted.
async function formIdsFromPage(env, requestUrl) {
  const page = await env.ASSETS.fetch(new URL('/claimaseat/', requestUrl));
  if (!page.ok) return [];
  const html = await page.text();
  const ids = new Set();
  for (const m of html.matchAll(/form:"https:\/\/tally\.so\/r\/([A-Za-z0-9]{4,12})"/g)) ids.add(m[1]);
  return [...ids].slice(0, 30);
}

async function countCompleted(id, key) {
  const res = await fetch(`https://api.tally.so/forms/${id}/submissions?filter=completed&limit=1`, {
    headers: { Authorization: `Bearer ${key}` },
  });
  if (!res.ok) return null;
  const data = await res.json();
  const n = data && data.totalNumberOfSubmissionsPerFilter && data.totalNumberOfSubmissionsPerFilter.completed;
  return typeof n === 'number' ? n : null;
}

export async function onRequestGet({ request, env, waitUntil }) {
  if (!env.TALLY_API_KEY) return json({ error: 'not_configured' }, 503, 'no-store');

  const cache = caches.default;
  const cacheKey = new Request(new URL('/api/seats', request.url).toString());
  const hit = await cache.match(cacheKey);
  if (hit) return hit;

  const ids = await formIdsFromPage(env, request.url);
  const taken = {};
  await Promise.all(
    ids.map(async (id) => {
      try {
        const n = await countCompleted(id, env.TALLY_API_KEY);
        if (n !== null) taken[id] = n;
      } catch (_) {
        /* leave this form out; the page keeps its default for it */
      }
    }),
  );

  const res = json({ taken, checkedAt: new Date().toISOString() }, 200, `public, max-age=${CACHE_SECONDS}`);
  waitUntil(cache.put(cacheKey, res.clone()));
  return res;
}
