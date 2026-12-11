/** Display formatting. Pure. */

// Intl formatters are expensive to construct, and toLocaleTimeString/toLocaleDateString
// build a throwaway one on every call — so each is built once per time zone, lazily, and reused.
const timeFmts = new Map();
let dateFmt = null;

function timeFormatter(timeZone, withZone) {
  const key = `${timeZone}|${withZone}`;
  let fmt = timeFmts.get(key);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat('en-US', {
      hour: '2-digit', minute: '2-digit', hour12: true, timeZone,
      ...(withZone ? { timeZoneName: 'short' } : {}),
    });
    timeFmts.set(key, fmt);
  }
  return fmt;
}

/** Clock time in `timeZone` (UTC by default), e.g. "09:00 AM". */
export function fmtTime(date, timeZone = 'UTC') {
  return timeFormatter(timeZone, false).format(date);
}

/** Clock time with the zone's short name, e.g. "09:59 AM MST". */
export function fmtTimeWithZone(date, timeZone = 'UTC') {
  return timeFormatter(timeZone, true).format(date);
}

/** Calendar date in UTC, e.g. "Aug 16". */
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
