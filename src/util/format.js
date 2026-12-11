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

/** Parse a "5h 30m" duration string back into minutes; 0 when it does not parse. */
export function parseDurationMin(duration) {
  const match = /^(\d+)\s*h\s*(\d+)\s*m?$/i.exec(String(duration ?? '').trim());
  if (!match) return 0;
  return Number(match[1]) * 60 + Number(match[2]);
}
