/** URL ↔ app view mapping. Pure. */
import { parseFlightCode } from './flightCode.js';

/**
 * Parse a pathname into a view:
 *   /                → { name: 'search' }
 *   /allflights      → { name: 'fleet' }
 *   /flight/UA1001   → { name: 'flight', number: 'UA1001' }
 * Anything else falls back to search.
 */
export function parseRoute(pathname) {
  const path = String(pathname ?? '/').replace(/\/+$/, '') || '/';
  if (path === '/allflights') return { name: 'fleet' };

  const match = /^\/flight\/([A-Za-z0-9 -]+)$/.exec(path);
  if (match) {
    return {
      name: 'flight',
      number: decodeURIComponent(match[1]).toUpperCase().replace(/\s+/g, ''),
    };
  }
  return { name: 'search' };
}

/** Canonical pathname for a parsed route. */
export function routePath(route) {
  if (route?.name === 'fleet') return '/allflights';
  if (route?.name === 'flight') return `/flight/${route.number}`;
  return '/';
}

/** URL segment for a user-typed flight code, e.g. "UA 1001" → "UA1001". */
export function flightRouteParam(raw) {
  const parsed = parseFlightCode(raw);
  if (parsed) return `${parsed.prefix}${parsed.number}`;
  return String(raw ?? '').toUpperCase().replace(/\s+/g, '');
}
