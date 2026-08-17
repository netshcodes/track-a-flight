/**
 * Server-side relay for AeroDataBox (via RapidAPI).
 *
 * It exists for two reasons: the API key must never reach the browser, and RapidAPI
 * does not permit browser origins anyway. The function stays a thin pass-through —
 * shaping the response into the app's flight record happens in src/services/flights.js,
 * so the mapping can be changed without redeploying a function.
 *
 * Responses are cached at the edge because the free RapidAPI tier is metered per request;
 * repeat lookups of the same flight on the same day should not each cost quota.
 */

const DEFAULT_HOST = 'aerodatabox.p.rapidapi.com';
const CACHE_SECONDS = 300;
const TIMEOUT_MS = 15_000;

/** "BA 112" / "ba112" → "BA112". AeroDataBox wants no spaces. */
function normaliseNumber(raw) {
  return String(raw ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const key  = process.env.RAPIDAPI_KEY;
  const host = process.env.RAPIDAPI_HOST || DEFAULT_HOST;

  if (!key) {
    // Distinct from a lookup failure: the deployment is simply not configured yet.
    return res.status(503).json({
      error: 'Flight data is not configured',
      detail: 'RAPIDAPI_KEY is not set on this deployment',
    });
  }

  // req.url is the reliable source for the path segment; req.query.number is a
  // Next.js convention that plain Vercel Functions do not populate.
  const pathname = (req.url ?? '').split('?')[0];
  const number = normaliseNumber(
    decodeURIComponent(pathname.replace(/^\/+api\/+flight\/*/, '')) || req.query?.number,
  );

  if (!/^[A-Z0-9]{3,8}$/.test(number)) {
    return res.status(400).json({ error: `Invalid flight number: ${number || '(none)'}` });
  }

  const params = new URLSearchParams({
    withAircraftImage: 'false',
    withLocation: 'true', // live position when the plan includes it; ignored otherwise
  });
  const url = `https://${host}/flights/number/${number}?${params}`;

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);

  try {
    const upstream = await fetch(url, {
      headers: {
        'X-RapidAPI-Key': key,
        'X-RapidAPI-Host': host,
        Accept: 'application/json',
      },
      signal: ctrl.signal,
    });

    const body = await upstream.text();

    if (upstream.status === 204 || (upstream.ok && body.trim() === '')) {
      return res.status(404).json({ error: 'No flight found with that number' });
    }
    if (upstream.status === 404) {
      return res.status(404).json({ error: 'No flight found with that number' });
    }
    if (upstream.status === 429) {
      return res.status(429).json({ error: 'Flight data quota exceeded' });
    }
    if (upstream.status === 401 || upstream.status === 403) {
      // Surfaced plainly: almost always a missing RapidAPI subscription or a bad key
      return res.status(502).json({
        error: 'Flight data rejected our credentials',
        detail: `Upstream ${upstream.status} — check the RapidAPI key and that the AeroDataBox subscription is active`,
      });
    }
    if (!upstream.ok) {
      return res.status(502).json({ error: `Flight data upstream returned ${upstream.status}` });
    }

    res.setHeader('Content-Type', 'application/json');
    res.setHeader(
      'Cache-Control',
      `public, s-maxage=${CACHE_SECONDS}, stale-while-revalidate=${CACHE_SECONDS * 2}`,
    );
    return res.status(200).send(body);
  } catch (err) {
    const timedOut = err.name === 'AbortError';
    return res.status(timedOut ? 504 : 502).json({
      error: timedOut ? 'Flight data request timed out' : 'Flight data request failed',
      detail: { name: err.name, code: err.cause?.code ?? err.code ?? null },
    });
  } finally {
    clearTimeout(timer);
  }
}
