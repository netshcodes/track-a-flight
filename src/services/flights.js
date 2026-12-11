/**
 * Live flight lookup via AeroDataBox, relayed through /api/flight/:number so the
 * RapidAPI key stays server-side.
 *
 * Everything this returns is real except where noted — contrast the previous version,
 * which hardcoded progress, altitude, speed and heading.
 */
import { FLIGHT_STATUS } from '../constants/index.js';
import {
  fmtTimeWithZone, fmtWeekdayDate, gcDistanceKm, gcDuration, hasPlottableRoute,
  makeUnknownAirport, parseFlightCode,
} from '../util/index.js';
import { getAirport } from './airports.js';

const TIMEOUT_MS = 20_000;

/** AeroDataBox status → the app's status vocabulary. */
const STATUS_MAP = {
  Expected:  FLIGHT_STATUS.SCHEDULED,
  CheckIn:   FLIGHT_STATUS.SCHEDULED,
  Boarding:  FLIGHT_STATUS.SCHEDULED,
  GateClosed: FLIGHT_STATUS.SCHEDULED,
  Departed:  FLIGHT_STATUS.EN_ROUTE,
  EnRoute:   FLIGHT_STATUS.EN_ROUTE,
  Approaching: FLIGHT_STATUS.EN_ROUTE,
  Arrived:   FLIGHT_STATUS.LANDED,
  Landed:    FLIGHT_STATUS.LANDED,
  Delayed:   FLIGHT_STATUS.DELAYED,
  Canceled:  FLIGHT_STATUS.DELAYED,
  Cancelled: FLIGHT_STATUS.DELAYED,
  Diverted:  FLIGHT_STATUS.DELAYED,
  Unknown:   FLIGHT_STATUS.SCHEDULED,
};

/** AeroDataBox timestamps look like "2026-08-17 10:35Z" — not quite ISO 8601. */
function parseUtc(stamp) {
  if (!stamp) return null;
  const iso = String(stamp).trim().replace(' ', 'T');
  const d = new Date(/Z$|[+-]\d{2}:?\d{2}$/.test(iso) ? iso : `${iso}Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}

function pickTime(slot) {
  return parseUtc(slot?.revisedTime?.utc) ?? parseUtc(slot?.scheduledTime?.utc);
}

/**
 * Choose which of the returned flights to show: the one currently airborne, else the
 * next upcoming, else the most recent. AeroDataBox returns several when a number is
 * operated on multiple days or by codeshare partners.
 */
function pickFlight(flights, nowMs) {
  const operated = flights.filter(f => f?.codeshareStatus !== 'IsCodeshared');
  const list = operated.length ? operated : flights;

  const airborne = list.find(f => {
    const dep = pickTime(f.departure);
    const arr = pickTime(f.arrival);
    return dep && arr && dep.getTime() <= nowMs && nowMs < arr.getTime();
  });
  if (airborne) return airborne;

  const upcoming = list
    .filter(f => (pickTime(f.departure)?.getTime() ?? 0) > nowMs)
    .sort((a, b) => pickTime(a.departure) - pickTime(b.departure))[0];
  return upcoming ?? list[list.length - 1];
}

/** Endpoint coordinates: prefer what the API gave us, fall back to the local airport DB. */
async function toEndpoint(slot) {
  const a = slot?.airport ?? {};
  const code = a.iata || a.icao || '—';
  const lat = a.location?.lat;
  const lon = a.location?.lon ?? a.location?.lng;
  const tz = a.timeZone || 'UTC';

  if (typeof lat === 'number' && typeof lon === 'number') {
    return {
      code, city: a.municipalityName || a.shortName || a.name || code,
      name: a.name || a.shortName || null, tz, lat, lng: lon,
    };
  }

  const known = (await getAirport(a.icao || a.iata)) ?? makeUnknownAirport(code);
  return {
    code, city: a.municipalityName || known.city || code,
    name: a.name || null, tz, lat: known.lat, lng: known.lng,
  };
}

/** Fraction of the flight elapsed, from the real timetable. */
function computeProgress(dep, arr, nowMs) {
  if (!dep || !arr) return 0;
  const from = dep.getTime();
  const to = arr.getTime();
  if (to <= from) return 0;
  return Math.min(1, Math.max(0, (nowMs - from) / (to - from)));
}

/** GET an API path and parse it, turning a non-JSON body into a legible error. */
async function fetchJson(path, signal) {
  const res = await fetch(path, { signal });
  // Read once as text: a missing /api route is served the SPA's index.html, and parsing
  // that as JSON would surface a cryptic "Unexpected token '<'" instead of the cause.
  const raw = await res.text();
  let payload = null;
  try {
    payload = raw ? JSON.parse(raw) : null;
  } catch {
    payload = null;
  }
  if (!payload) {
    throw new Error(res.ok
      ? 'Flight API returned a non-JSON response. Serve the app with `npm run dev:api`, not plain Vite.'
      : `HTTP ${res.status}`);
  }
  if (!res.ok) {
    // The relay reports its own failures as JSON; surface that text, it is user-facing
    throw new Error(payload.error ?? `HTTP ${res.status}`);
  }
  return payload;
}

export async function lookupFlight(rawInput) {
  const parsed = parseFlightCode(rawInput);
  if (!parsed) throw new Error(`Cannot parse flight code: ${rawInput}`);

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);

  let payload;
  try {
    payload = await fetchJson(`/api/flight/${parsed.prefix}${parsed.number}`, ctrl.signal);
  } catch (err) {
    if (err.name === 'AbortError') throw new Error('Request timed out');
    throw err;
  } finally {
    clearTimeout(timer);
  }

  const flights = Array.isArray(payload) ? payload : [payload];
  if (!flights.length || !flights[0]) throw new Error('No flight found with that number');

  const nowMs = Date.now();
  const f = pickFlight(flights, nowMs);

  const dep = pickTime(f.departure);
  const arr = pickTime(f.arrival);
  const schedDep = parseUtc(f.departure?.scheduledTime?.utc);
  const schedArr = parseUtc(f.arrival?.scheduledTime?.utc);
  const [origin, destination] = await Promise.all([
    toEndpoint(f.departure),
    toEndpoint(f.arrival),
  ]);

  const durationMin = dep && arr ? Math.round((arr - dep) / 60000) : null;
  const live = f.location ?? null;

  return {
    airline:      f.airline?.name ?? `${parsed.prefix} Airlines`,
    flightNumber: f.number ?? `${parsed.prefix} ${parsed.number}`,
    status:       STATUS_MAP[f.status] ?? FLIGHT_STATUS.SCHEDULED,
    origin,
    destination,

    departure: dep ? fmtTimeWithZone(dep, origin.tz) : '--:--',
    arrival:   arr ? fmtTimeWithZone(arr, destination.tz) : '--:--',
    departureDate: dep ? fmtWeekdayDate(dep, origin.tz) : null,
    arrivalDate:   arr ? fmtWeekdayDate(arr, destination.tz) : null,
    // Negative = ahead of schedule ("6 min early"), positive = late
    departureDeltaMin: dep && schedDep ? Math.round((dep - schedDep) / 60000) : null,
    arrivalDeltaMin:   arr && schedArr ? Math.round((arr - schedArr) / 60000) : null,
    distanceKm: hasPlottableRoute({ origin, destination })
      ? Math.round(gcDistanceKm(origin, destination))
      : null,
    duration:  durationMin
      ? `${Math.floor(durationMin / 60)}h ${durationMin % 60}m`
      : gcDuration(origin, destination),
    progress:  computeProgress(dep, arr, nowMs),

    // Live telemetry only on plans that include it; '—' rather than a plausible fake
    livePosition: live ? { lat: live.lat, lng: live.lon ?? live.lng } : null,
    altitude: live?.altitude?.feet ?? live?.pressureAltitude?.feet ?? '—',
    speed:    live?.groundSpeed?.kt ?? live?.speed?.kt ?? '—',
    heading:  live?.trueTrack?.deg != null ? `${Math.round(live.trueTrack.deg)}°` : '—',

    aircraft: f.aircraft?.model
      ? `${f.aircraft.model}${f.aircraft.reg ? ` (${f.aircraft.reg})` : ''}`
      : 'Unknown aircraft',
    gate:     { dep: f.departure?.gate ?? '—',    arr: f.arrival?.gate ?? '—' },
    terminal: { dep: f.departure?.terminal ?? '—', arr: f.arrival?.terminal ?? '—' },
    baggage:  f.arrival?.baggageBelt ?? '—',
    weather:  { temp: '—', desc: '—', emoji: '—' },

    _live: true,
    /** Real scheduled departure, so the day strip stops inventing 09:00 UTC. */
    _depUtc: dep ? { hour: dep.getUTCHours(), minute: dep.getUTCMinutes() } : null,
  };
}

/* ── Fleet: airport FIDS ─────────────────────────────────────────────────────── */

const MAX_FLEET = 80;

/** "2026-12-11 05:10-08:00" → "05:10 AM" (already the airport's local clock). */
function fmtLocalStamp(stamp) {
  const m = /\s(\d{2}):(\d{2})/.exec(String(stamp ?? ''));
  if (!m) return '--:--';
  const h = Number(m[1]) % 12 || 12;
  return `${String(h).padStart(2, '0')}:${m[2]} ${Number(m[1]) < 12 ? 'AM' : 'PM'}`;
}

/** Endpoint from a FIDS airport record; synchronous because the payload has coordinates. */
function syncEndpoint(a) {
  if (!a) return null;
  const lat = a.location?.lat;
  const lon = a.location?.lon ?? a.location?.lng;
  const code = a.iata || a.icao || '—';
  return {
    code,
    city: a.municipalityName || a.shortName || a.name || code,
    name: a.name || a.shortName || null,
    tz: a.timeZone || 'UTC',
    lat: typeof lat === 'number' ? lat : 0,
    lng: typeof lon === 'number' ? lon : 0,
  };
}

/** One FIDS entry → the flight-record shape the map and modal already understand. */
function toFleetRecord(entry, hub) {
  const depM = entry?.departure;
  const arrM = entry?.arrival;
  const origin = syncEndpoint(depM?.airport) ?? (depM ? hub : null);
  const destination = syncEndpoint(arrM?.airport) ?? (arrM ? hub : null);
  if (!origin || !destination || !entry?.number) return null;

  const dep = parseUtc(depM?.revisedTime?.utc) ?? parseUtc(depM?.scheduledTime?.utc);
  const arr = parseUtc(arrM?.revisedTime?.utc) ?? parseUtc(arrM?.scheduledTime?.utc);
  const durationMin = dep && arr ? Math.round((arr - dep) / 60000) : null;

  return {
    airline:      entry.airline?.name ?? 'Unknown airline',
    flightNumber: entry.number,
    status:       STATUS_MAP[entry.status] ?? FLIGHT_STATUS.SCHEDULED,
    origin,
    destination,
    departure: fmtLocalStamp(depM?.revisedTime?.local ?? depM?.scheduledTime?.local),
    arrival:   fmtLocalStamp(arrM?.revisedTime?.local ?? arrM?.scheduledTime?.local),
    duration: durationMin
      ? `${Math.floor(durationMin / 60)}h ${durationMin % 60}m`
      : gcDuration(origin, destination),
    progress: computeProgress(dep, arr, Date.now()),
    altitude: '—', speed: '—', heading: '—',
    aircraft: entry.aircraft?.model
      ? `${entry.aircraft.model}${entry.aircraft.reg ? ` (${entry.aircraft.reg})` : ''}`
      : 'Unknown aircraft',
    gate:     { dep: depM?.gate ?? '—', arr: arrM?.gate ?? '—' },
    terminal: { dep: depM?.terminal ?? '—', arr: arrM?.terminal ?? '—' },
    baggage:  arrM?.baggageBelt ?? '—',
    weather:  { temp: '—', desc: '—', emoji: '—' },
    _live: true,
  };
}

/** Departures + arrivals at one airport, as flight records. */
export async function lookupAirportFlights(code) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);

  let payload;
  try {
    payload = await fetchJson(`/api/airport/${code}`, ctrl.signal);
  } catch (err) {
    if (err.name === 'AbortError') throw new Error('Request timed out');
    throw err;
  } finally {
    clearTimeout(timer);
  }

  const known = await getAirport(code);
  const hub = known
    ? { code, city: known.city, name: null, tz: 'UTC', lat: known.lat, lng: known.lng }
    : { code, city: code, name: null, tz: 'UTC', lat: 0, lng: 0 };

  return [...(payload.departures ?? []), ...(payload.arrivals ?? [])]
    .map(entry => toFleetRecord(entry, hub))
    .filter(f => f && hasPlottableRoute(f));
}

/**
 * Every flight we can list across `codes`, deduped and capped so the map stays light.
 * A failed airport is skipped; callers decide what to show when nothing comes back.
 */
export async function lookupFleet(codes) {
  const results = await Promise.allSettled(codes.map(lookupAirportFlights));
  const seen = new Set();
  const out = [];

  for (const result of results) {
    if (result.status !== 'fulfilled') continue;
    for (const f of result.value) {
      const key = `${f.flightNumber}|${f.departure}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(f);
      if (out.length >= MAX_FLEET) return out;
    }
  }
  return out;
}
