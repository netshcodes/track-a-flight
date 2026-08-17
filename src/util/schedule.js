import { FLIGHT_STATUS } from '../constants/index.js';
import { fmtDate, fmtTime, parseDurationMin } from './format.js';

/** Departure time assumed for every generated instance, in UTC. */
const DEP_HOUR = 9;
const DEP_MIN = 0;

const DAY_LABELS = { '-1': 'Yesterday', 0: 'Today', 1: 'Tomorrow' };

/**
 * Yesterday / today / tomorrow instances of a flight, each with its own status and
 * progress. Departure is assumed at 09:00 UTC, so only one instance is ever EN ROUTE
 * and only within its block time.
 */
export function buildScheduleInstances(flight) {
  const durMin = parseDurationMin(flight.duration);
  const now    = new Date();
  const nowMs  = now.getTime();
  const year   = now.getUTCFullYear();
  const month  = now.getUTCMonth();
  const date   = now.getUTCDate();

  return [-1, 0, 1].map(dayOffset => {
    const depDate = new Date(Date.UTC(year, month, date + dayOffset, DEP_HOUR, DEP_MIN, 0, 0));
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
      dep:      fmtTime(depDate),
      arr:      fmtTime(new Date(arrMs)),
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
  return {
    ...baseFlight,
    progress:  instance.progress,
    status:    instance.status,
    departure: instance.dep,
    arrival:   instance.arr,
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
