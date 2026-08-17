/** Display formatting. Pure. */

// Intl formatters are expensive to construct, and toLocaleTimeString/toLocaleDateString
// build a throwaway one on every call — so each is built once, lazily, and reused.
let timeFmt = null;
let dateFmt = null;

/** UTC clock time, e.g. "09:00 AM". */
export function fmtTime(date) {
  timeFmt ??= new Intl.DateTimeFormat('en-US', {
    hour: '2-digit', minute: '2-digit', timeZone: 'UTC', hour12: true,
  });
  return timeFmt.format(date);
}

/** UTC calendar date, e.g. "Aug 16". */
export function fmtDate(date) {
  dateFmt ??= new Intl.DateTimeFormat('en-US', {
    month: 'short', day: 'numeric', timeZone: 'UTC',
  });
  return dateFmt.format(date);
}

/** Minutes as "2h 25m". */
export function fmtMinutes(totalMin) {
  const m = Math.max(0, Math.round(totalMin));
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}

/** Parse a "5h 30m" duration string back into minutes. */
export function parseDurationMin(duration) {
  const [h, m] = (duration || '0h 0m')
    .replace('h ', ':').replace('m', '').split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}
