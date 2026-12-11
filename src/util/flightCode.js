import { IATA_TO_ICAO_AIRLINE, FLIGHTS } from '../constants/index.js';

// Hoisted: recompiling these on every keystroke-driven parse is wasted work.
const ICAO_CODE_RE = /^([A-Z]{3})(\d{1,4}[A-Z]?)$/;
const IATA_CODE_RE = /^([A-Z]{2})(\d{1,4}[A-Z]?)$/;

/** "aa 257" / "AA257" → "AA257": uppercase, no whitespace. */
function normalizeCode(raw) {
  return raw.toUpperCase().replace(/\s+/g, '');
}

/**
 * Split a user-typed flight number into its airline prefix, number, and ICAO callsign
 * form. Accepts "UAL2202" and "AA 257" alike; null if unparseable.
 */
export function parseFlightCode(raw) {
  const s = normalizeCode(raw);

  const icao = s.match(ICAO_CODE_RE);
  if (icao) return { prefix: icao[1], number: icao[2], callsign: s };

  const iata = s.match(IATA_CODE_RE);
  if (iata) {
    const airline = IATA_TO_ICAO_AIRLINE[iata[1]] ?? iata[1];
    return { prefix: iata[1], number: iata[2], callsign: `${airline}${iata[2]}` };
  }
  return null;
}

/** Resolve user input to a demo-flight key, or null if there is no fallback for it. */
export function normalizeFlight(raw) {
  const key = normalizeCode(raw);
  return FLIGHTS[key] ? key : null;
}
