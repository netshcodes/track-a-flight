import { FLIGHT_STATUS, STATUS_KIND } from '../constants/index.js';

/**
 * Collapse a status string into a visual kind. Three components style these differently,
 * so they share the decision here and keep their own classes.
 */
export function statusKind(status) {
  if (status === FLIGHT_STATUS.ON_TIME || status === FLIGHT_STATUS.EN_ROUTE) {
    return STATUS_KIND.GOOD;
  }
  if (status === FLIGHT_STATUS.ON_GROUND) return STATUS_KIND.WARNING;
  return STATUS_KIND.BAD;
}

/** Placeholder record for an airport missing from the database. */
export function makeUnknownAirport(code) {
  return { iata: code, city: code, lat: 0, lng: 0 };
}

/** True when both endpoints have usable coordinates (0,0 means "unknown"). */
export function hasPlottableRoute(flight) {
  const o = flight?.origin;
  const d = flight?.destination;
  return Boolean(o && d) &&
    !(o.lat === 0 && o.lng === 0) &&
    !(d.lat === 0 && d.lng === 0);
}

/** "Gate B22 → 45A"-style pair, or "—" when either side is missing. */
export function formatPair(pair) {
  return pair?.dep && pair?.arr ? `${pair.dep} → ${pair.arr}` : '—';
}

/** The three live telemetry readouts, formatted once for every panel that shows them. */
export function liveStats(flight) {
  return [
    { label: 'ALT', value: (flight.altitude ?? 0).toLocaleString(), unit: 'ft' },
    { label: 'SPD', value: String(flight.speed ?? '—'), unit: 'kts' },
    { label: 'HDG', value: String(flight.heading ?? '—'), unit: '' },
  ];
}
