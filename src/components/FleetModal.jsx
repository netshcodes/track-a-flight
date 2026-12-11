import { useEffect } from 'react';
import { clsx } from 'clsx';
import { STATUS_KIND } from '../constants/index.js';
import { progressPercent, statusKind } from '../util/index.js';

/**
 * Summary card for a plane clicked on the fleet map. Enter opens the full details,
 * Escape (or the backdrop) closes it.
 */
export default function FleetModal({ flight: f, onView, onDismiss }) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Enter') { e.preventDefault(); onView(f); }
      if (e.key === 'Escape') onDismiss();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [f, onView, onDismiss]);

  const kind = statusKind(f.status);
  const pct  = progressPercent(f);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-ink/30 px-5 fade-in"
      onClick={onDismiss}
    >
      <div
        className="w-full max-w-sm bg-white border-3 border-ink shadow-[8px_8px_0_0_#0A0A0A] pop-in"
        role="dialog"
        aria-modal="true"
        aria-label={`${f.flightNumber} flight summary`}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-ink text-cream px-5 py-4 flex items-end justify-between border-b-3 border-ink">
          <div>
            <div className="text-[10px] font-bold tracking-[3px] opacity-60">{f.airline?.toUpperCase()}</div>
            <div className="font-black text-3xl tracking-tight">{f.flightNumber}</div>
          </div>
          <span className={clsx(
            'font-black text-xs border-3 px-2.5 py-1 self-center',
            kind === STATUS_KIND.GOOD    ? 'border-green bg-green text-ink' :
            kind === STATUS_KIND.WARNING ? 'border-yellow bg-yellow text-ink' :
                                           'border-red bg-red text-white'
          )}>{f.status}</span>
        </div>

        {/* Route + progress */}
        <div className="px-5 py-4">
          <div className="flex items-center justify-between mb-3">
            <div>
              <div className="font-black text-xl">{f.origin?.code}</div>
              <div className="text-[10px] text-ink/50 font-bold">{f.departure}</div>
            </div>
            <div className="text-center px-2">
              <div className="text-xs font-black text-ink/30">→</div>
              <div className="text-[9px] text-ink/40 font-bold">{f.duration}</div>
            </div>
            <div className="text-right">
              <div className="font-black text-xl">{f.destination?.code}</div>
              <div className="text-[10px] text-ink/50 font-bold">{f.arrival}</div>
            </div>
          </div>

          <div className="relative h-3 bg-white border-3 border-ink">
            <div className="absolute inset-y-0 left-0 bg-blue" style={{ width: `${pct}%` }} />
          </div>
          <div className="text-[10px] font-bold text-ink/40 mt-1">{pct}% complete</div>
        </div>

        {/* Actions */}
        <div className="px-5 pb-5 flex gap-3">
          <button
            onClick={onDismiss}
            className="flex-1 bg-white text-ink font-black text-sm border-3 border-ink
                       shadow-neo px-4 py-2.5 hover:bg-yellow hover:translate-x-[2px]
                       hover:translate-y-[2px] hover:shadow-none transition-all duration-100"
          >Close</button>
          <button
            onClick={() => onView(f)}
            className="flex-1 bg-blue text-white font-black text-sm border-3 border-ink
                       shadow-neo px-4 py-2.5 hover:translate-x-[2px] hover:translate-y-[2px]
                       hover:shadow-none transition-all duration-100"
          >View details ↵</button>
        </div>
      </div>
    </div>
  );
}
