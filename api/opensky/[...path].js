/**
 * Server-side relay for the OpenSky Network REST API.
 *
 * This exists because OpenSky answers with
 *   Access-Control-Allow-Origin: https://opensky-network.org
 * so a browser on our own domain is refused. The request has to be made server-side;
 * there is no client-only workaround.
 *
 * Responses are cached at Vercel's edge, so many visitors cost one upstream call per
 * window. That matters: an anonymous OpenSky client gets only ~400 credits/day.
 * To raise it, register an OpenSky API client and add an OAuth2 client-credentials
 * token fetch here (OpenSky retired Basic Auth) — see auth.opensky-network.org.
 */

const UPSTREAM = 'https://opensky-network.org/api';

/** Explicit allow-list. Without it this endpoint would be an open proxy. */
const ALLOWED_ENDPOINTS = new Set(['routes', 'states/all']);

const CACHE_SECONDS = 30;
const TIMEOUT_MS = 10_000;

/** Our own mount point, stripped off to leave the upstream endpoint. */
const MOUNT_RE = /^\/+api\/+opensky\/*/;

/**
 * Split `/api/opensky/states/all?icao24=abc` into { endpoint: 'states/all',
 * search: 'icao24=abc' }. Falls back to req.query.path so this keeps working if it is
 * ever run under a framework that does populate catch-all params.
 */
function parseRequest(req) {
  const raw = req.url ?? '';
  const q = raw.indexOf('?');
  const pathname = q === -1 ? raw : raw.slice(0, q);

  const params = new URLSearchParams(q === -1 ? '' : raw.slice(q + 1));
  params.delete('path'); // never forward a framework-injected route param upstream

  let endpoint = pathname.replace(MOUNT_RE, '').replace(/^\/+|\/+$/g, '');

  if (!endpoint) {
    const p = req.query?.path;
    endpoint = (Array.isArray(p) ? p : [p]).filter(Boolean).join('/');
  }

  return { endpoint, search: params.toString() };
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // Parse req.url rather than req.query.path: the `[...path]` param is a Next.js
  // convention, and plain Vercel Functions do not populate it, so req.query.path is
  // empty here. req.url always carries the real path, in dev and in production alike.
  const { endpoint, search } = parseRequest(req);

  if (!ALLOWED_ENDPOINTS.has(endpoint)) {
    return res.status(404).json({
      error: `Unsupported endpoint: ${endpoint || '(none)'}`,
      allowed: [...ALLOWED_ENDPOINTS],
    });
  }

  const url = `${UPSTREAM}/${endpoint}${search ? `?${search}` : ''}`;

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);

  try {
    const upstream = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: ctrl.signal,
    });

    if (!upstream.ok) {
      // 404 is meaningful to the client (no route on file); everything else is our problem
      const status = upstream.status === 404 ? 404 : 502;
      return res.status(status).json({ error: `OpenSky returned ${upstream.status}` });
    }

    const body = await upstream.text();
    res.setHeader('Content-Type', 'application/json');
    res.setHeader(
      'Cache-Control',
      `public, s-maxage=${CACHE_SECONDS}, stale-while-revalidate=${CACHE_SECONDS * 2}`,
    );
    return res.status(200).send(body);
  } catch (err) {
    const timedOut = err.name === 'AbortError';
    return res
      .status(timedOut ? 504 : 502)
      .json({ error: timedOut ? 'OpenSky request timed out' : 'OpenSky request failed' });
  } finally {
    clearTimeout(timer);
  }
}
