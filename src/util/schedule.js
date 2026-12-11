import { FLIGHT_STATUS } from '../constants/index.js';
import { fmtDate, fmtTime, parseDurationMin } from './format.js';

/**
 * Fallback departure time, used only when the provider gave us none (demo data). Live
 * lookups carry the real scheduled time in flight._depUtc, which is what makes the
 * yesterday/today/tomorrow rows honest instead of every flight leaving at 09:00.
 */
const FALLBACK_DEP = { hour: 9, minute: 0 };

const DAY_LABELS = { '-1': 'Yesterday', 0: 'Today', 1: 'Tomorrow' };

/**
 * Yesterday / today / tomorrow instances of a flight, each with its own status and
 * progress, anchored on the flight's real scheduled departure time.
 *
 * This assumes the flight operates daily at the same time — true of most scheduled
 * services, but the neighbouring days are an extrapolation, not fetched data. Only the
 * instance whose block time contains "now" is ever EN ROUTE.
 */
export function buildScheduleInstances(flight) {
  const durMin = parseDurationMin(flight.duration);
  const dep    = flight._depUtc ?? FALLBACK_DEP;
  const now    = new Date();
  const nowMs  = now.getTime();
  const year   = now.getUTCFullYear();
  const month  = now.getUTCMonth();
  const date   = now.getUTCDate();

  return [-1, 0, 1].map(dayOffset => {
    const depDate = new Date(Date.UTC(year, month, date + dayOffset, dep.hour, dep.minute, 0, 0));
    const depMs   = depDate.getTime();
    const arrMs   = depMs + durMin * 60000;

    const isPast    = arrMs < nowMs;
    const isCurrent = depMs <= nowMs && nowMs < arrMs;

    let status, isClickable;
    if (isPast)         { status = FLIGHT_STATUS.LANDED;    isClickable = false; }
    else if (isCurrent) { status = FLIGHT_STATUS.EN_ROUTE;  isClickable = true;  }
    else                { status = FLIGHT_STATUS.SCHEDULED; isClickable = true;  }

    return {
      dayOffset,
      dayLabel: DAY_LABELS[dayOffset],
      dateStr:  fmtDate(depDate),
      dep:      fmtTime(depDate, flight.origin?.tz),
      arr:      fmtTime(new Date(arrMs), flight.destination?.tz),
      status,
      isClickable,
      progress: isCurrent ? (nowMs - depMs) / (arrMs - depMs) : isPast ? 1 : 0,
      isCurrent,
    };
  });
}

/**
 * The instance to open the map on: the airborne one if there is one, otherwise the next
 * selectable (upcoming) one, otherwise today's. Keeps the user off a picker screen.
 */
export function pickDefaultInstance(instances) {
  return instances.find(i => i.isCurrent)
    ?? instances.find(i => i.isClickable)
    ?? instances[instances.length - 1];
}

/** Project a schedule instance's timing and status onto the base flight record. */
export function applyInstance(baseFlight, instance) {
  // Today's row on a live lookup describes the very flight the provider reported, so its
  // real status and times win over the extrapolated ones.
  if (instance.dayOffset === 0 && baseFlight._live) return { ...baseFlight };

  return {
    ...baseFlight,
    progress:  instance.progress,
    status:    instance.status,
    departure: instance.dep,
    arrival:   instance.arr,
    // The real date / delay belongs to the live instance; other days are extrapolated
    departureDate: instance.dateStr,
    arrivalDate:   null,
    departureDeltaMin: null,
    arrivalDeltaMin:   null,
  };
}

/** Minutes left before arrival, from a flight's duration and progress. */
export function remainingMinutes(flight) {
  const total = parseDurationMin(flight.duration);
  return Math.round(total * (1 - (flight.progress ?? 0)));
}

/** Progress as a whole percentage. */
export function progressPercent(flight) {
  return Math.round((flight.progress ?? 0) * 100);
}
