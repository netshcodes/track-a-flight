/** Great-circle geometry. Pure — no DOM, no Leaflet, no network. */

const TO_RAD = Math.PI / 180;
const EARTH_R_KM = 6371;
const CRUISE_KMH = 850;

/** Central angle between two coordinates, in radians (haversine). */
function centralAngle(lat1, lng1, lat2, lng2) {
  const dφ = (lat2 - lat1) * TO_RAD;
  const dλ = (lng2 - lng1) * TO_RAD;
  const a =
    Math.sin(dφ / 2) ** 2 +
    Math.cos(lat1 * TO_RAD) * Math.cos(lat2 * TO_RAD) * Math.sin(dλ / 2) ** 2;
  return 2 * Math.asin(Math.sqrt(a));
}

/**
 * Points along the great-circle arc between two coordinates, as [lat, lng] pairs.
 * The endpoint trig is invariant across steps, so it is hoisted out of the loop
 * rather than recomputed for every one of the 81 points.
 */
export function gcArc(lat1, lng1, lat2, lng2, steps = 80) {
  const φ1 = lat1 * TO_RAD, λ1 = lng1 * TO_RAD;
  const φ2 = lat2 * TO_RAD, λ2 = lng2 * TO_RAD;
  const sinφ1 = Math.sin(φ1), cosφ1 = Math.cos(φ1);
  const sinφ2 = Math.sin(φ2), cosφ2 = Math.cos(φ2);
  const sinλ1 = Math.sin(λ1), cosλ1 = Math.cos(λ1);
  const sinλ2 = Math.sin(λ2), cosλ2 = Math.cos(λ2);

  const c = centralAngle(lat1, lng1, lat2, lng2);

  const pts = new Array(steps + 1);
  if (c === 0) {
    for (let i = 0; i <= steps; i++) pts[i] = [lat1, lng1];
    return pts;
  }

  const sinC = Math.sin(c);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const A = Math.sin((1 - t) * c) / sinC;
    const B = Math.sin(t * c) / sinC;

    const x = A * cosφ1 * cosλ1 + B * cosφ2 * cosλ2;
    const y = A * cosφ1 * sinλ1 + B * cosφ2 * sinλ2;
    const z = A * sinφ1 + B * sinφ2;

    pts[i] = [Math.atan2(z, Math.sqrt(x * x + y * y)) / TO_RAD, Math.atan2(y, x) / TO_RAD];
  }
  return pts;
}

/** Initial bearing from A to B, in degrees (0-360). */
export function bearing(lat1, lng1, lat2, lng2) {
  const φ1 = lat1 * TO_RAD, φ2 = lat2 * TO_RAD;
  const Δλ = (lng2 - lng1) * TO_RAD;
  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
  return ((Math.atan2(y, x) / TO_RAD) + 360) % 360;
}

/** Great-circle distance between two airports, in km. */
export function gcDistanceKm(from, to) {
  return EARTH_R_KM * centralAngle(from.lat, from.lng, to.lat, to.lng);
}

/** Rough block time between two airports at cruise speed, as "5h 30m" (or "—"). */
export function gcDuration(from, to) {
  if (!from?.lat || !to?.lat) return '—';
  const hrs = gcDistanceKm(from, to) / CRUISE_KMH;
  const h = Math.floor(hrs);
  return `${h}h ${Math.round((hrs - h) * 60)}m`;
}
