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

// Route data barely changes (OpenSky's own updateTime for these records is 2020-2022),
// so cache it hard at the edge: one slow upstream call serves everyone for an hour.
const CACHE_SECONDS = 3600;

// Generous, because OpenSky is markedly slower from cloud egress IPs than from a laptop.
// Paired with maxDuration: 30 in vercel.json, or the platform would cut us off first.
const TIMEOUT_MS = 25_000;
const RETRIES = 1;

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
  const startedAt = Date.now();
  let lastError = null;

  for (let attempt = 0; attempt <= RETRIES; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    try {
      const upstream = await fetch(url, {
        // A descriptive UA is required by OpenSky's terms and makes throttling less likely
        headers: { Accept: 'application/json', 'User-Agent': 'track-a-flight/1.0 (+github.com/netshdev/track-a-flight)' },
        signal: ctrl.signal,
      });

      if (upstream.status === 404) {
        // Meaningful to the client: OpenSky has no route on file for this callsign
        return res.status(404).json({ error: 'No route on file for that callsign' });
      }
      if (!upstream.ok) {
        lastError = { kind: 'status', status: upstream.status };
        continue;
      }

      const body = await upstream.text();
      res.setHeader('Content-Type', 'application/json');
      res.setHeader(
        'Cache-Control',
        `public, s-maxage=${CACHE_SECONDS}, stale-while-revalidate=${CACHE_SECONDS * 2}`,
      );
      return res.status(200).send(body);
    } catch (err) {
      // Distinguishes "upstream is slow" (AbortError) from "upstream refused us"
      // (ECONNREFUSED / ENOTFOUND / EAI_AGAIN) — a very different problem to fix.
      lastError = {
        kind: err.name === 'AbortError' ? 'timeout' : 'network',
        name: err.name,
        code: err.cause?.code ?? err.code ?? null,
        message: err.message,
      };
    } finally {
      clearTimeout(timer);
    }
  }

  return res.status(lastError?.kind === 'timeout' ? 504 : 502).json({
    error: 'OpenSky unreachable from the server',
    detail: lastError,
    elapsedMs: Date.now() - startedAt,
    attempts: RETRIES + 1,
  });
}
