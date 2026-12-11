import { memo, useState, useRef, useEffect, useCallback } from 'react';
import { SUGGESTIONS } from '../constants/index.js';
import { parseFlightCode } from '../util/index.js';
import { clsx } from 'clsx';
import DemoBadge from './DemoBadge.jsx';

const EXAMPLES = ['AA 257', 'UAL 2202', 'DL 402', 'BA 112'];
const SOURCES = ['demo', 'live'];

// The plane enters off-screen left, orbits the middle container, and leaves right.
// Coordinates are in a 400x360 box matched to the search content; overflow is visible,
// so the entry and exit travel across the whole viewport.
const FLIGHT_PATH = 'M -500 180 C -250 180 0 10 200 10 C 420 10 480 140 460 180 C 440 260 300 350 200 350 C 60 350 -60 260 -40 180 C -20 100 120 40 220 40 C 420 40 700 70 900 90';

// Static bits — created once instead of on every keystroke render
const GRID_BACKDROP = (
  <div className="absolute -inset-12 opacity-[0.04] pointer-events-none grid-drift"
    style={{ backgroundImage: 'linear-gradient(#000 1px, transparent 1px), linear-gradient(90deg, #000 1px, transparent 1px)',
             backgroundSize: '48px 48px' }} />
);

const SEARCH_ICON = (
  <svg className="w-5 h-5 flex-shrink-0 text-ink/40" fill="none" viewBox="0 0 20 20">
    <circle cx="8.5" cy="8.5" r="5.5" stroke="currentColor" strokeWidth="2"/>
    <path d="M13 13l3.5 3.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
  </svg>
);

const SPINNER = (
  <svg className="w-5 h-5 flex-shrink-0 spin text-blue" fill="none" viewBox="0 0 24 24">
    <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeDasharray="30 60" />
  </svg>
);

const ENTER_HINT = (
  <kbd className="text-xs font-bold text-ink/30 border-2 border-ink/20 px-1.5 py-0.5 flex-shrink-0">↵</kbd>
);

// Memoized: stays mounted behind the map in tracked mode, so App re-renders shouldn't reach it
function SearchOverlay({ onTrack, loading, hidden, source, onSourceChange, onSeeAll }) {
  const [query, setQuery]       = useState('');
  const [activeIdx, setActiveIdx] = useState(-1);
  const [focused, setFocused]   = useState(false);
  const [confirm, setConfirm]   = useState(null); // unparseable query awaiting a decision
  const inputRef = useRef(null);

  useEffect(() => { inputRef.current?.focus(); }, []);

  const q = query.toUpperCase().replace(/\s/g, '');
  // Demo mode has no dropdown: the TRY chips are the demo flight list.
  const matches = source === 'demo'
    ? []
    : SUGGESTIONS
      .filter(s => !q || s.key.startsWith(q) || s.code.replace(/\s/g, '').toUpperCase().startsWith(q))
      .slice(0, 5);
  const examples = source === 'demo' ? SUGGESTIONS.map(s => s.code) : EXAMPLES;
  const showLiveRow = source === 'live' && q.length >= 2;
  const rowCount = matches.length + (showLiveRow ? 1 : 0);

  const submit = useCallback((val) => {
    const v = (val ?? query).trim();
    if (!v) return;
    // Live lookups need a full airline + number; ask before spending a request on "UA"
    if (source === 'live' && !parseFlightCode(v)) {
      setConfirm(v);
      return;
    }
    setActiveIdx(-1);
    onTrack(v);
  }, [query, source, onTrack]);

  const handleKey = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActiveIdx(i => Math.min(i + 1, rowCount - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActiveIdx(i => Math.max(i - 1, 0)); }
    else if (e.key === 'Enter') {
      e.preventDefault();
      if (activeIdx >= 0 && activeIdx < matches.length) submit(matches[activeIdx].key);
      else submit();
    }
    else if (e.key === 'Escape') { setActiveIdx(-1); }
  };

  return (
    <div
      id="search-overlay"
      aria-hidden={hidden || undefined}
      className={clsx(
        'absolute inset-0 z-20 flex flex-col items-center justify-center bg-cream px-5',
        'transition-opacity duration-300 ease-out',
        hidden ? 'opacity-0 pointer-events-none' : 'opacity-100',
      )}
    >
      {/* Logo */}
      <img
        src="/icon.svg"
        alt="FlightTrack"
        className="intro absolute top-6 left-8 w-8 h-8 shadow-neo-sm"
      />

      {/* Demo / Live source toggle */}
      <div
        className="intro absolute top-6 right-6 z-10 flex flex-col items-end gap-1.5"
        style={{ '--intro-delay': '60ms' }}
      >
        <div className="flex border-3 border-ink shadow-neo-sm bg-white">
          {SOURCES.map(s => (
            <button
              key={s}
              onClick={() => onSourceChange(s)}
              aria-pressed={source === s}
              className={clsx(
                'px-3 py-1.5 text-[10px] font-black tracking-[1.5px] uppercase transition-colors',
                source === s
                  ? s === 'demo' ? 'bg-yellow text-ink' : 'bg-blue text-white'
                  : 'text-ink/40 hover:text-ink'
              )}
            >
              {s}
            </button>
          ))}
        </div>
        {source === 'demo' && <DemoBadge />}
      </div>

      {/* Background grid lines (neobrutalism texture) */}
      {GRID_BACKDROP}

      <div className="w-full max-w-lg relative z-10">
        {/* Landing flight: enters left, orbits the content, exits right */}
        <svg
          className="landing-flight absolute inset-0 w-full h-full pointer-events-none"
          viewBox="0 0 400 360"
          fill="none"
          aria-hidden="true"
          preserveAspectRatio="xMidYMid meet"
        >
          {/* Dashed orbit, fades in with the plane and out once it has left */}
          <ellipse
            cx="200" cy="180" rx="240" ry="170"
            className="landing-track"
            stroke="#0A0A0A"
            strokeWidth="1.5"
            strokeDasharray="4 6"
          />
          <g className="landing-plane">
            <animateMotion
              dur="2s"
              begin="0.15s"
              fill="freeze"
              rotate="auto"
              path={FLIGHT_PATH}
            />
            {/* Paper-plane dart, drawn around the origin so rotate="auto" aims it */}
            <path
              d="M -9 0 L 7 -6 L 3 0 L 7 6 Z"
              fill="#0052FF"
              stroke="#0A0A0A"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
          </g>
        </svg>

        {/* Headline */}
        <div className="intro relative mb-4" style={{ '--intro-delay': '120ms' }}>
          <h1 className="font-black text-[clamp(36px,6vw,60px)] leading-[1.08] tracking-tight text-ink text-center">
            Track any<br />flight, <span className="text-blue">live.</span>
          </h1>
        </div>
        <p className="intro text-center text-ink/50 font-medium mb-8 text-sm" style={{ '--intro-delay': '200ms' }}>
          {source === 'demo'
            ? 'Demo mode — pick a flight below to explore the app offline.'
            : 'Enter a flight number to see real-time position & info.'}
        </p>

        {/* Search box */}
        <div className="intro relative z-10" style={{ '--intro-delay': '260ms' }}>
          <div className="flex items-center gap-3 bg-white border-3 border-ink shadow-neo px-4 transition-all duration-100
                          focus-within:shadow-neo-lg focus-within:-translate-x-[2px] focus-within:-translate-y-[2px]">
            {/* Search icon */}
            {SEARCH_ICON}

            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={e => { setQuery(e.target.value); setActiveIdx(-1); }}
              onKeyDown={handleKey}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              placeholder={source === 'demo' ? 'Pick a demo flight or type a number' : 'Flight number (e.g. UAL2202, AA257)'}
              className="flex-1 bg-transparent outline-none py-4 font-semibold text-base text-ink placeholder:text-ink/30"
              autoComplete="off"
              spellCheck={false}
            />

            {loading ? SPINNER : ENTER_HINT}
          </div>

          {/* Suggestion list + live search row */}
          {focused && rowCount > 0 && (
            <div className="absolute top-full left-0 right-0 bg-white border-3 border-ink border-t-0 shadow-neo z-30 max-h-[min(320px,50vh)] overflow-y-auto neo-scroll">
              {matches.map((s, i) => (
                <div
                  key={s.key}
                  className={clsx(
                    'flex items-center gap-3 px-4 py-2.5 cursor-pointer border-b-2 border-ink/10 transition-colors',
                    i === activeIdx ? 'bg-yellow' : 'hover:bg-yellow/40'
                  )}
                  onMouseDown={() => submit(s.key)}
                  onMouseEnter={() => setActiveIdx(i)}
                >
                  <span className="font-black text-sm text-blue min-w-[56px]">{s.code}</span>
                  <span className="text-xs text-ink/60 flex-1 truncate">{s.from} → {s.to}</span>
                  <span className="text-[10px] font-black px-2 py-0.5 border-2 border-ink/20 text-ink/40">LIVE</span>
                </div>
              ))}

              {showLiveRow && (
                <div
                  className={clsx(
                    'flex items-center gap-3 px-4 py-3 cursor-pointer transition-colors',
                    activeIdx === matches.length ? 'bg-yellow' : 'hover:bg-yellow/40'
                  )}
                  onMouseDown={() => submit()}
                  onMouseEnter={() => setActiveIdx(matches.length)}
                >
                  <span className="text-blue font-black text-sm">↵</span>
                  <span className="text-sm font-semibold text-ink">
                    Search live for <span className="text-blue font-black">{query.trim().toUpperCase()}</span>
                  </span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Example chips */}
        <div className="intro flex items-center gap-2 mt-5 flex-wrap justify-center" style={{ '--intro-delay': '340ms' }}>
          <span className="text-xs font-bold text-ink/40 tracking-wider">TRY:</span>
          {examples.map(ex => (
            <button
              key={ex}
              onClick={() => submit(ex)}
              className="font-bold text-xs border-3 border-ink shadow-neo-sm px-3 py-1.5 bg-white
                         hover:bg-yellow hover:shadow-none hover:translate-x-[2px] hover:translate-y-[2px]
                         transition-all duration-100"
            >{ex}</button>
          ))}
        </div>

        {/* Every bundled flight on one map */}
        <button
          onClick={onSeeAll}
          className="intro mx-auto w-fit mt-4 flex items-center gap-2 font-black text-xs
                     tracking-wider uppercase border-3 border-ink shadow-neo-sm px-4 py-2 bg-white
                     hover:bg-yellow hover:shadow-none hover:translate-x-[2px] hover:translate-y-[2px]
                     transition-all duration-100"
          style={{ '--intro-delay': '420ms' }}
        >
          See all flights <span aria-hidden="true">→</span>
        </button>
      </div>

      {/* Footer credits */}
      <footer
        className="intro absolute bottom-5 left-0 right-0 z-10 flex flex-wrap items-center
                   justify-center gap-x-3 gap-y-1 px-5 text-[10px] font-bold tracking-wider
                   text-ink/40 uppercase"
        style={{ '--intro-delay': '480ms' }}
      >
        <span>
          Built by{' '}
          <a
            href="https://github.com/netshcodes"
            target="_blank"
            rel="noreferrer"
            className="text-ink/60 hover:text-ink underline decoration-2 underline-offset-2"
          >@netshcodes</a>
        </span>
        <span aria-hidden="true">·</span>
        <a
          href="https://netsh.codes"
          target="_blank"
          rel="noreferrer"
          className="text-ink/60 hover:text-ink underline decoration-2 underline-offset-2"
        >netsh.codes</a>
        <span aria-hidden="true">·</span>
        <a
          href="https://x.com/netshcodes"
          target="_blank"
          rel="noreferrer"
          className="text-ink/60 hover:text-ink underline decoration-2 underline-offset-2"
        >X / @netshcodes</a>
      </footer>

      {/* Confirm before a live lookup on an incomplete code */}
      {confirm && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-ink/30 px-5 fade-in"
          onClick={() => setConfirm(null)}
        >
          <div
            className="w-full max-w-sm bg-white border-3 border-ink shadow-[8px_8px_0_0_#0A0A0A] p-5 pop-in"
            role="alertdialog"
            aria-modal="true"
            onClick={e => e.stopPropagation()}
          >
            <div className="font-black text-lg mb-1">Are you sure?</div>
            <p className="text-sm text-ink/60 font-medium mb-4">
              “{confirm}” doesn’t look like a complete flight number. Use an airline code plus a
              number, e.g. <span className="font-black text-ink">UA 89</span>.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setConfirm(null)}
                className="flex-1 bg-yellow text-ink font-black text-sm border-3 border-ink
                           shadow-neo px-4 py-2.5 hover:translate-x-[2px] hover:translate-y-[2px]
                           hover:shadow-none transition-all duration-100"
              >Edit</button>
              <button
                onClick={() => { const v = confirm; setConfirm(null); onTrack(v); }}
                className="flex-1 bg-blue text-white font-black text-sm border-3 border-ink
                           shadow-neo px-4 py-2.5 hover:translate-x-[2px] hover:translate-y-[2px]
                           hover:shadow-none transition-all duration-100"
              >Search anyway</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default memo(SearchOverlay);
