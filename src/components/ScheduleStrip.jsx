import { memo } from 'react';
import { clsx } from 'clsx';

/**
 * Yesterday / today / tomorrow pills along the bottom of the map. Since there is no
 * picker screen, this is the only place the user sees which day is on the map — so the
 * selected pill is marked, not just the airborne one.
 *
 * Memoized: App re-renders on unrelated state, but these props rarely change.
 */
function ScheduleStrip({ instances, onSelect, selectedDayOffset }) {
  if (!instances?.length) return null;

  return (
    // left-16 clears Leaflet's bottomleft zoom control; .schedule-strip sets `bottom`
    // per breakpoint so the pills stay inside the map area on mobile too.
    <div className="absolute schedule-strip left-16 right-2 z-10 flex gap-2 items-end
                    overflow-x-auto md:overflow-visible md:right-auto">
      {instances.map(inst => {
        const selected = inst.dayOffset === selectedDayOffset;
        const dark     = inst.isCurrent || selected; // light text on a dark pill

        return (
          <div
            key={inst.dayOffset}
            onClick={() => inst.isClickable && onSelect(inst)}
            aria-current={selected ? 'true' : undefined}
            title={
              selected ? `${inst.dayLabel} flight — shown on the map`
              : inst.isClickable ? `Show ${inst.dayLabel} flight`
              : `${inst.dayLabel} flight (${inst.status})`
            }
            className={clsx(
              'border-2 px-3 py-2 text-xs leading-tight transition-all duration-100 select-none shrink-0',
              inst.isCurrent
                ? 'bg-blue text-white border-blue font-black'
                : selected
                  ? 'bg-ink text-cream border-ink font-black cursor-pointer'
                  : inst.isClickable
                    ? 'bg-white text-ink border-ink cursor-pointer hover:bg-yellow hover:-translate-y-[2px] hover:shadow-[3px_3px_0_0_#0A0A0A]'
                    : 'bg-white/50 text-ink/35 border-ink/25 cursor-not-allowed',
              // Selected pill is raised out of the row so it reads as active at a glance
              selected && 'shadow-[3px_3px_0_0_#0A0A0A] -translate-y-[2px] scale-[1.04]'
            )}
          >
            <div className={clsx(
              'text-[8px] font-black tracking-[1.5px] uppercase mb-0.5',
              inst.isCurrent ? 'text-white/70' : selected ? 'text-cream/60'
                : inst.isClickable ? 'text-ink/50' : 'text-ink/25'
            )}>
              {inst.isCurrent ? '● NOW' : inst.dayLabel.toUpperCase()}
            </div>
            <div className="font-bold text-[11px]">{inst.dep}</div>
            <div className={clsx('text-[9px]', dark ? 'text-white/60' : 'text-ink/40')}>
              → {inst.arr}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default memo(ScheduleStrip);
