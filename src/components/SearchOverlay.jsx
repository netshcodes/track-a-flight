import React, { memo, useState, useRef, useEffect, useCallback } from 'react';
import { SUGGESTIONS } from '../constants/index.js';
import { clsx } from 'clsx';

const EXAMPLES = ['AA 257', 'UAL 2202', 'DL 402', 'BA 112'];

// Static bits — created once instead of on every keystroke render
const HIDDEN_STYLE = { opacity: 0, visibility: 'hidden', pointerEvents: 'none' };

const GRID_BACKDROP = (
  <div className="absolute inset-0 opacity-[0.04] pointer-events-none"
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
function SearchOverlay({ onTrack, loading, hidden }) {
  const [query, setQuery]      = useState('');
  const [sugs, setSugs]        = useState([]);
  const [activeIdx, setActiveIdx] = useState(-1);
  const [focused, setFocused]  = useState(false);
  const inputRef = useRef(null);

  useEffect(() => { inputRef.current?.focus(); }, []);

  const filter = (val) => {
    setQuery(val);
    const q = val.toUpperCase().replace(/\s/g, '');
    if (!q) { setSugs([]); return; }
    setSugs(
      SUGGESTIONS.filter(s => s.key.startsWith(q) || s.code.replace(/\s/g,'').toUpperCase().startsWith(q)).slice(0, 5)
    );
    setActiveIdx(-1);
  };

  const submit = useCallback((val) => {
    const v = val || query;
    if (!v.trim()) return;
    setSugs([]);
    onTrack(v.trim());
  }, [query, onTrack]);

  const handleKey = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActiveIdx(i => Math.min(i+1, sugs.length-1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActiveIdx(i => Math.max(i-1, 0)); }
    else if (e.key === 'Enter') {
      e.preventDefault();
      if (activeIdx >= 0 && sugs[activeIdx]) submit(sugs[activeIdx].key);
      else submit();
    }
    else if (e.key === 'Escape') { setSugs([]); }
  };

  return (
    <div
      id="search-overlay"
      className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-cream px-5"
      style={hidden ? HIDDEN_STYLE : undefined}
    >
      {/* Logo */}
      <div className="absolute top-7 left-8 font-black text-sm tracking-[4px] text-ink uppercase">
        FLIGHTTRACK
      </div>

      {/* Background grid lines (neobrutalism texture) */}
      {GRID_BACKDROP}

      <div className="w-full max-w-lg relative z-10">
        {/* Headline */}
        <h1 className="font-black text-[clamp(36px,6vw,60px)] leading-[1.08] tracking-tight text-ink mb-4 text-center">
          Track any<br />flight, <span className="text-blue">live.</span>
        </h1>
        <p className="text-center text-ink/50 font-medium mb-8 text-sm">
          Enter a flight number to see real-time position & info.
        </p>

        {/* Search box */}
        <div className="relative">
          <div className="flex items-center gap-3 bg-white border-3 border-ink shadow-neo px-4 transition-all duration-100
                          focus-within:shadow-neo-lg focus-within:-translate-x-[2px] focus-within:-translate-y-[2px]">
            {/* Search icon */}
            {SEARCH_ICON}

            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={e => filter(e.target.value)}
              onKeyDown={handleKey}
              onFocus={() => setFocused(true)}
              onBlur={() => { setFocused(false); setTimeout(() => setSugs([]), 150); }}
              placeholder="Flight number (e.g. UAL2202, AA257)"
              className="flex-1 bg-transparent outline-none py-4 font-semibold text-base text-ink placeholder:text-ink/30"
              autoComplete="off"
              spellCheck={false}
            />

            {loading ? SPINNER : ENTER_HINT}
          </div>

          {/* Suggestions — mock matches */}
          {sugs.length > 0 && (
            <div className="absolute top-full left-0 right-0 bg-white border-3 border-ink border-t-0 shadow-neo z-30">
              {sugs.map((s, i) => (
                <div
                  key={s.key}
                  className={clsx(
                    'flex items-center gap-3 px-4 py-2.5 cursor-pointer border-b-2 border-ink/10 last:border-0 transition-colors',
                    i === activeIdx ? 'bg-yellow' : 'hover:bg-yellow/40'
                  )}
                  onMouseDown={() => submit(s.key)}
                >
                  <span className="font-black text-sm text-blue min-w-[56px]">{s.code}</span>
                  <span className="text-xs text-ink/60 flex-1 truncate">{s.from} → {s.to}</span>
                  <span className={clsx(
                    'text-[10px] font-black px-2 py-0.5 border-2 border-ink',
                    s.status === 'ON TIME' ? 'bg-green text-white' : 'bg-red text-white'
                  )}>{s.status}</span>
                </div>
              ))}
            </div>
          )}

          {/* Live search hint when no mock match */}
          {sugs.length === 0 && query.trim().length >= 2 && focused && (
            <div className="absolute top-full left-0 right-0 bg-white border-3 border-ink border-t-0 shadow-neo z-30">
              <div
                className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-yellow/40 transition-colors"
                onMouseDown={() => submit()}
              >
                <span className="text-blue font-black text-sm">↵</span>
                <span className="text-sm font-semibold text-ink">
                  Search live for <span className="text-blue font-black">{query.trim().toUpperCase()}</span>
                </span>
                <span className="ml-auto text-[10px] font-black text-ink/40 border-2 border-ink/20 px-1.5 py-0.5">LIVE</span>
              </div>
            </div>
          )}
        </div>

        {/* Example chips */}
        <div className="flex items-center gap-2 mt-5 flex-wrap justify-center">
          <span className="text-xs font-bold text-ink/40 tracking-wider">TRY:</span>
          {EXAMPLES.map(ex => (
            <button
              key={ex}
              onClick={() => submit(ex)}
              className="font-bold text-xs border-3 border-ink shadow-neo-sm px-3 py-1.5 bg-white
                         hover:bg-yellow hover:shadow-none hover:translate-x-[2px] hover:translate-y-[2px]
                         transition-all duration-100"
            >{ex}</button>
          ))}
        </div>
      </div>
    </div>
  );
}

export default memo(SearchOverlay);
