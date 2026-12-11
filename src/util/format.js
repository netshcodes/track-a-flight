/** Display formatting. Pure. */

// Intl formatters are expensive to construct, and toLocaleTimeString/toLocaleDateString
// build a throwaway one on every call — so each is built once per time zone, lazily, and reused.
const timeFmts = new Map();
const dateFmts = new Map();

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

function dateFormatter(timeZone, withWeekday) {
  const key = `${timeZone}|${withWeekday}`;
  let fmt = dateFmts.get(key);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat('en-US', {
      month: 'short', day: 'numeric', timeZone,
      ...(withWeekday ? { weekday: 'short' } : {}),
    });
    dateFmts.set(key, fmt);
  }
  return fmt;
}

/** Calendar date in `timeZone` (UTC by default), e.g. "Aug 16". */
export function fmtDate(date, timeZone = 'UTC') {
  return dateFormatter(timeZone, false).format(date);
}

/** Weekday + date in `timeZone`, e.g. "Fri, Dec 11". */
export function fmtWeekdayDate(date, timeZone = 'UTC') {
  return dateFormatter(timeZone, true).format(date);
}

/** "6 min early" / "12 min late"; null when on time or unknown. */
export function fmtDelta(minutes) {
  if (minutes == null || minutes === 0) return null;
  const m = Math.abs(Math.round(minutes));
  return `${m} min ${minutes < 0 ? 'early' : 'late'}`;
}

/** Parse a "5h 30m" duration string back into minutes; 0 when it does not parse. */
export function parseDurationMin(duration) {
  const match = /^(\d+)\s*h\s*(\d+)\s*m?$/i.exec(String(duration ?? '').trim());
  if (!match) return 0;
  return Number(match[1]) * 60 + Number(match[2]);
}
