import { memo, useState } from 'react';
import { clsx } from 'clsx';
import { STATUS_KIND } from '../constants/index.js';
import { fmtDelta, progressPercent, statusKind, liveStats } from '../util/index.js';

// Memoized: only re-render when the flight changes, not on every App render
function MobileSheet({ flight: f, onDismiss }) {
  const [collapsed, setCollapsed] = useState(false);
  const pct  = progressPercent(f);
  const kind = statusKind(f.status);

  let startY = 0;
  const handleTouchStart = e => { startY = e.touches[0].clientY; };
  const handleTouchEnd   = e => {
    if (e.changedTouches[0].clientY - startY > 80) onDismiss();
  };

  return (
    <div
      id="mobile-sheet"
      className="absolute bottom-0 left-0 right-0 z-30 bg-cream border-t-3 border-ink
                 md:hidden overflow-y-auto neo-scroll"
      style={{ maxHeight: '60vh', transform: 'translateY(0)' }}
    >
      {/* Handle */}
      <div
        className="flex justify-center py-3 cursor-grab active:cursor-grabbing"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onClick={() => setCollapsed(c => !c)}
      >
        <div className="w-10 h-1 bg-ink/30 rounded-full" />
      </div>

      {!collapsed && (
        <div className="px-4 pb-8">
          {/* Header */}
          <div className="flex items-center justify-between mb-4">
            <div>
              <div className="text-[9px] font-black tracking-[2.5px] text-ink/40">{f.airline?.toUpperCase()}</div>
              <div className="font-black text-2xl">{f.flightNumber}</div>
            </div>
            <span className={clsx(
              'font-black text-xs border-3 border-ink px-2 py-1',
              kind === STATUS_KIND.GOOD    ? 'bg-green text-white' :
              kind === STATUS_KIND.WARNING ? 'bg-yellow text-ink' : 'bg-red text-white'
            )}>{f.status}</span>
          </div>

          {/* Route */}
          <div className="flex items-center gap-3 bg-white border-3 border-ink shadow-neo-sm p-3 mb-4">
            <div>
              <div className="font-black text-xl">{f.origin?.code}</div>
              <div className="text-xs text-blue font-bold">{f.departure}</div>
              {f.departureDate && <div className="text-[9px] text-ink/40 font-bold">{f.departureDate}</div>}
              {f.departureDeltaMin ? (
                <div className={`text-[9px] font-black ${f.departureDeltaMin < 0 ? 'text-green' : 'text-red'}`}>
                  {fmtDelta(f.departureDeltaMin)}
                </div>
              ) : null}
            </div>
            <div className="flex-1 text-center">
              <div className="text-sm text-ink/30 font-black">→</div>
              <div className="text-[10px] text-ink/40 font-bold">{f.duration}</div>
            </div>
            <div className="text-right">
              <div className="font-black text-xl">{f.destination?.code}</div>
              <div className="text-xs text-blue font-bold">{f.arrival}</div>
              {f.arrivalDate && <div className="text-[9px] text-ink/40 font-bold">{f.arrivalDate}</div>}
              {f.arrivalDeltaMin ? (
                <div className={`text-[9px] font-black ${f.arrivalDeltaMin < 0 ? 'text-green' : 'text-red'}`}>
                  {fmtDelta(f.arrivalDeltaMin)}
                </div>
              ) : null}
            </div>
          </div>

          {/* Progress */}
          <div className="mb-4">
            <div className="flex justify-between mb-1.5">
              <span className="text-[10px] font-black tracking-wider text-ink/40">PROGRESS</span>
              <span className="font-black text-xs text-blue">{pct}%</span>
            </div>
            <div className="relative h-3 bg-white border-3 border-ink">
              <div className="absolute inset-y-0 left-0 bg-blue" style={{ width: `${pct}%` }} />
              <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 bg-yellow border-2 border-ink"
                   style={{ left: `${pct}%` }} />
            </div>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-3 gap-2 mb-4">
            {liveStats(f).map(s => (
              <div key={s.label} className="bg-white border-3 border-ink shadow-neo-sm p-2">
                <div className="text-[8px] font-black tracking-wider text-ink/40">{s.label}</div>
                <div className="font-black text-sm leading-none mt-1">{s.value}</div>
                {s.unit && <div className="text-[9px] text-ink/40 mt-0.5">{s.unit}</div>}
              </div>
            ))}
          </div>

          {/* Weather */}
          {f.weather?.emoji !== '—' && (
            <div className="bg-yellow border-3 border-ink shadow-neo-sm p-3 flex gap-2 items-center">
              <span className="text-xl">{f.weather?.emoji}</span>
              <div>
                <div className="font-black text-sm">{f.destination?.city}  {f.weather?.temp}°F  {f.weather?.desc}</div>
                <div className="text-xs text-ink/50 mt-0.5">Destination weather at arrival</div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default memo(MobileSheet);
