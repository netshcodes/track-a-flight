/** Live flight lookup via the OpenSky Network (proxied at /opensky). */
import { AIRLINE_NAMES, FLIGHT_STATUS } from '../constants/index.js';
import { gcDuration, makeUnknownAirport, parseFlightCode } from '../util/index.js';
import { getAirport } from './airports.js';

const ROUTE_TIMEOUT_MS = 10000;

async function fetchRoute(callsign, timeoutMs = ROUTE_TIMEOUT_MS) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    // /api/opensky is our own serverless relay — OpenSky's CORS policy blocks the
    // browser from calling it directly. Same path in dev (Vite proxies it) and in prod.
    const res = await fetch(`/api/opensky/routes?callsign=${callsign}`, { signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (data?.route?.length >= 2) return data;
    throw new Error('No route data in response');
  } catch (err) {
    if (err.name === 'AbortError') throw new Error('Request timed out');
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

function toEndpoint(airport, fallbackCode) {
  return {
    code: airport.iata || fallbackCode,
    city: airport.city || fallbackCode,
    lat:  airport.lat,
    lng:  airport.lng,
  };
}

/**
 * Resolve a user-typed flight number into a full flight record.
 * Throws if the code is unparseable or the route cannot be fetched.
 */
export async function lookupFlight(rawInput) {
  const parsed = parseFlightCode(rawInput);
  if (!parsed) throw new Error(`Cannot parse flight code: ${rawInput}`);

  const route = await fetchRoute(parsed.callsign);
  const depICAO = route.route[0];
  const arrICAO = route.route.at(-1);

  // Both airport lookups run in parallel and share a shard request when they collide
  const [dep, arr] = await Promise.all([getAirport(depICAO), getAirport(arrICAO)]);
  const depAirport = dep ?? makeUnknownAirport(depICAO);
  const arrAirport = arr ?? makeUnknownAirport(arrICAO);

  return {
    airline:      AIRLINE_NAMES[parsed.prefix] ?? `${parsed.prefix} Airlines`,
    flightNumber: `${parsed.prefix} ${parsed.number}`,
    status:       FLIGHT_STATUS.EN_ROUTE,
    origin:       toEndpoint(depAirport, depICAO),
    destination:  toEndpoint(arrAirport, arrICAO),
    livePosition: null,
    departure: '--:--',
    arrival:   '--:--',
    duration:  gcDuration(depAirport, arrAirport),
    progress:  0.5,
    altitude:  35000,
    speed:     470,
    heading:   '---',
    aircraft:  'Commercial Aircraft',
    gate:      { dep: '—', arr: '—' },
    terminal:  { dep: '—', arr: '—' },
    baggage:   '—',
    weather:   { temp: '—', desc: '—', emoji: '—' },
    _live: true,
  };
}
