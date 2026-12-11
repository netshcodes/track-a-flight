import { memo, useEffect, useRef } from 'react';
import { clsx } from 'clsx';
import { animatePanelRows } from '../animation/transitions.js';
import { STATUS_KIND } from '../constants/index.js';
import { fmtDelta, formatPair, liveStats, progressPercent, remainingMinutes, statusKind } from '../util/index.js';

// Memoized: the biggest tree in tracked mode — only re-render when the flight changes
function DetailsPanel({ flight: f, onBack }) {
  const panelRef = useRef(null);
  const pct      = progressPercent(f);
  const kind     = statusKind(f.status);
  const isOnTime = kind === STATUS_KIND.GOOD;
  const isGround = kind === STATUS_KIND.WARNING;

  // Stagger in children on mount / flight change (GSAP chunk is already warm here)
  useEffect(() => {
    if (!panelRef.current) return;
    animatePanelRows(panelRef.current.querySelectorAll('.panel-row'));
  }, [f.flightNumber]);

  const remainingMin = remainingMinutes(f);

  return (
    <aside
      id="details-panel"
      ref={panelRef}
      className="absolute top-0 right-0 bottom-0 z-30 flex flex-col bg-cream
                 border-l-3 border-ink w-[clamp(280px,30vw,400px)]
                 overflow-y-auto neo-scroll hidden md:flex"
      style={{ paddingTop: '60px' }}
    >
      {/* ── Header strip ── */}
      <div className="panel-row bg-ink text-cream px-5 py-4 border-b-3 border-ink">
        <div className="text-[10px] font-bold tracking-[3px] opacity-60 mb-1">{f.airline?.toUpperCase()}</div>
        <div className="flex items-end justify-between">
          <span className="font-black text-4xl tracking-tight">{f.flightNumber}</span>
          <span className={clsx(
            'font-black text-xs border-3 px-2.5 py-1 self-center',
            isOnTime  ? 'border-green bg-green text-ink' :
            isGround  ? 'border-yellow bg-yellow text-ink' :
                        'border-red bg-red text-white'
          )}>
            {isOnTime ? '●' : isGround ? '◆' : '▲'}&nbsp;{f.status}
          </span>
        </div>
      </div>

      {/* ── Route ── */}
      <div className="panel-row flex items-center gap-0 border-b-3 border-ink">
        <div className="flex-1 px-5 py-4 border-r-3 border-ink">
          <div className="font-black text-2xl">{f.origin?.code}</div>
          <div className="text-xs text-ink/50 font-medium mt-0.5 truncate" title={f.origin?.name ?? ''}>
            {f.origin?.name ?? f.origin?.city}
          </div>
          <div className="font-bold text-blue text-sm mt-2">{f.departure}</div>
          {f.departureDate && <div className="text-[10px] text-ink/40 font-medium">{f.departureDate}</div>}
          {f.departureDeltaMin ? (
            <div className={clsx('text-[10px] font-black', f.departureDeltaMin < 0 ? 'text-green' : 'text-red')}>
              {fmtDelta(f.departureDeltaMin)}
            </div>
          ) : null}
        </div>
        <div className="px-3 py-4 text-center border-r-3 border-ink min-w-[70px]">
          <div className="text-xl font-black text-ink/20">→</div>
          <div className="text-[10px] font-bold text-ink/40 mt-1 whitespace-nowrap">{f.duration}</div>
        </div>
        <div className="flex-1 px-5 py-4">
          <div className="font-black text-2xl">{f.destination?.code}</div>
          <div className="text-xs text-ink/50 font-medium mt-0.5 truncate" title={f.destination?.name ?? ''}>
            {f.destination?.name ?? f.destination?.city}
          </div>
          <div className="font-bold text-blue text-sm mt-2">{f.arrival}</div>
          {f.arrivalDate && <div className="text-[10px] text-ink/40 font-medium">{f.arrivalDate}</div>}
          {f.arrivalDeltaMin ? (
            <div className={clsx('text-[10px] font-black', f.arrivalDeltaMin < 0 ? 'text-green' : 'text-red')}>
              {fmtDelta(f.arrivalDeltaMin)}
            </div>
          ) : null}
        </div>
      </div>

      {/* ── Progress ── */}
      <div className="panel-row px-5 py-4 border-b-3 border-ink">
        <div className="flex justify-between items-center mb-2">
          <span className="text-[10px] font-black tracking-[2px] text-ink/40">PROGRESS</span>
          <span className="font-black text-sm text-blue">{pct}%</span>
        </div>
        <div className="relative h-4 bg-white border-3 border-ink">
          <div
            id="progress-fill"
            className="absolute inset-y-0 left-0 bg-blue"
            style={{ width: `${pct}%` }}
          />
          <div
            id="progress-dot"
            className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 bg-yellow border-3 border-ink z-10"
            style={{ left: `${pct}%` }}
          />
        </div>
        <div className="text-xs text-ink/40 font-medium mt-1.5">
          {Math.floor(remainingMin / 60)}h {remainingMin % 60}m remaining
        </div>
      </div>

      {/* ── Live data cards ── */}
      <div className="panel-row px-5 py-4 border-b-3 border-ink">
        <div className="text-[10px] font-black tracking-[2px] text-ink/40 mb-3">LIVE DATA</div>
        <div className="grid grid-cols-3 gap-2">
          {liveStats(f).map(s => (
            <div key={s.label} className="bg-white border-3 border-ink shadow-neo-sm p-2.5">
              <div className="text-[8px] font-black tracking-[1.5px] text-ink/40 mb-1">{s.label}</div>
              <div className="font-black text-base leading-none">{s.value}</div>
              {s.unit && <div className="text-[9px] text-ink/40 font-medium mt-1">{s.unit}</div>}
            </div>
          ))}
        </div>
      </div>

      {/* ── Flight info rows ── */}
      <div className="panel-row px-5 py-4 border-b-3 border-ink">
        <div className="text-[10px] font-black tracking-[2px] text-ink/40 mb-3">FLIGHT INFO</div>
        <div className="divide-y-2 divide-ink/10">
          {[
            ['Aircraft',  f.aircraft],
            ['Distance',  f.distanceKm ? `${f.distanceKm.toLocaleString()} km` : '—'],
            ['Gate',      formatPair(f.gate)],
            ['Terminal',  formatPair(f.terminal)],
            ['Baggage',   f.baggage],
          ].map(([k, v]) => (
            <div key={k} className="flex justify-between items-center py-2">
              <span className="text-xs text-ink/50 font-medium">{k}</span>
              <span className="text-xs font-bold text-ink">{v}</span>
            </div>
          ))}
        </div>
      </div>

      {/* ── Weather ── */}
      {f.weather?.emoji !== '—' && (
        <div className="panel-row mx-5 my-4 bg-yellow border-3 border-ink shadow-neo p-3.5 flex gap-3 items-center">
          <span className="text-2xl flex-shrink-0">{f.weather?.emoji}</span>
          <div>
            <div className="font-black text-sm text-ink">
              {f.destination?.city}  {f.weather?.temp}°F  {f.weather?.desc}
            </div>
            <div className="text-xs text-ink/60 font-medium mt-0.5">Destination at arrival</div>
          </div>
        </div>
      )}

      {/* Real data note */}
      {f._live && (
        <div className="panel-row mx-5 mb-4 bg-blue border-3 border-ink shadow-neo-sm px-3 py-2 flex gap-2 items-center">
          <span className="w-2 h-2 bg-green rounded-full pulse-dot flex-shrink-0" />
          <span className="text-xs font-bold text-white">Live data via AeroDataBox</span>
        </div>
      )}
    </aside>
  );
}

export default memo(DetailsPanel);
