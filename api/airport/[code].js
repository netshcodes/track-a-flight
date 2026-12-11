/**
 * Server-side relay for AeroDataBox FIDS (airport departures + arrivals).
 *
 * Same contract as api/flight/[number].js: the API key stays server-side and the
 * response is cached at the edge so opening the fleet repeatedly does not spend quota.
 * Shaping the list into the app's flight records happens in src/services/flights.js.
 */

const DEFAULT_HOST = 'aerodatabox.p.rapidapi.com';
const CACHE_SECONDS = 300;
const TIMEOUT_MS = 15_000;

/** "jfk" / "KJFK" → "JFK" / "KJFK". */
function normaliseCode(raw) {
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
    return res.status(503).json({
      error: 'Flight data is not configured',
      detail: 'RAPIDAPI_KEY is not set on this deployment',
    });
  }

  const pathname = (req.url ?? '').split('?')[0];
  const code = normaliseCode(
    decodeURIComponent(pathname.replace(/^\/+api\/+airport\/*/, '')) || req.query?.code,
  );

  if (!/^[A-Z0-9]{3,4}$/.test(code)) {
    return res.status(400).json({ error: `Invalid airport code: ${code || '(none)'}` });
  }

  // A short window around now keeps the list readable and the map light; the flags drop
  // codeshares, cargo and private flights, which are not useful in a passenger fleet.
  const params = new URLSearchParams({
    offsetMinutes: '-60',
    durationMinutes: '180',
    withLeg: 'true',
    withAircraftImage: 'false',
    withLocation: 'false',
    withCodeshared: 'false',
    withCargo: 'false',
    withPrivate: 'false',
  });
  const codeType = code.length === 4 ? 'icao' : 'iata';
  const url = `https://${host}/flights/airports/${codeType}/${code}?${params}`;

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

    if (upstream.status === 404 || (upstream.ok && body.trim() === '')) {
      return res.status(404).json({ error: 'No flights found for that airport' });
    }
    if (upstream.status === 429) {
      return res.status(429).json({ error: 'Flight data quota exceeded' });
    }
    if (upstream.status === 401 || upstream.status === 403) {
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
