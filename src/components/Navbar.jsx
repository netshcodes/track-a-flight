import { memo, useState } from 'react';
import { clsx } from 'clsx';
import DemoBadge from './DemoBadge.jsx';
import { STATUS_KIND } from '../constants/index.js';
import { statusKind } from '../util/index.js';

// Memoized: only flight / loading changes affect this bar
function Navbar({ flight, onSearch, onBack, loading, demo }) {
  const [q, setQ] = useState(flight?.flightNumber ?? '');

  return (
    <nav id="navbar" className="absolute top-0 left-0 right-0 z-30 h-[60px] flex items-center gap-3 px-4
                                bg-cream border-b-3 border-ink shadow-[0_3px_0_#0A0A0A]">
      {/* Logo */}
      <img
        src="/icon.svg"
        alt="FlightTrack"
        className="w-7 h-7 flex-shrink-0 shadow-neo-sm hidden sm:block"
      />

      {/* Back button */}
      <button
        onClick={onBack}
        className="flex-shrink-0 w-9 h-9 flex items-center justify-center
                   border-3 border-ink shadow-neo-sm bg-white font-black text-ink
                   hover:bg-yellow hover:shadow-none hover:translate-x-[2px] hover:translate-y-[2px]
                   transition-all duration-100"
        title="Back to search"
      >←</button>

      {/* Search pill */}
      <div className={clsx(
        'flex items-center gap-2 flex-1 max-w-sm bg-white border-3 border-ink px-3',
        'h-[38px] shadow-neo-sm focus-within:shadow-neo focus-within:-translate-x-[1px] focus-within:-translate-y-[1px]',
        'transition-all duration-100'
      )}>
        <svg className="w-3.5 h-3.5 flex-shrink-0 text-ink/40" fill="none" viewBox="0 0 20 20">
          <circle cx="8.5" cy="8.5" r="5.5" stroke="currentColor" strokeWidth="2"/>
          <path d="M13 13l3.5 3.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
        </svg>
        <input
          value={q}
          onChange={e => setQ(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter') onSearch(q.trim());
            if (e.key === 'Escape') onBack();
          }}
          className="flex-1 bg-transparent outline-none font-bold text-sm text-ink"
          autoComplete="off"
          spellCheck={false}
        />
        {loading && (
          <svg className="w-4 h-4 spin text-blue flex-shrink-0" fill="none" viewBox="0 0 24 24">
            <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeDasharray="30 60"/>
          </svg>
        )}
      </div>

      {/* Flight badge */}
      {flight && (
        <div className="flex items-center gap-2 ml-auto flex-shrink-0">
          {demo && <DemoBadge />}
          <span className="font-black text-sm text-ink border-3 border-ink px-3 py-1 bg-white shadow-neo-sm hidden md:block">
            {flight.flightNumber}
          </span>
          <span className={clsx(
            'font-black text-xs border-3 border-ink px-2.5 py-1 shadow-neo-sm',
            statusKind(flight.status) === STATUS_KIND.GOOD    ? 'bg-green text-white' :
            statusKind(flight.status) === STATUS_KIND.WARNING ? 'bg-yellow text-ink' :
                                                               'bg-red text-white'
          )}>
            {flight.status}
          </span>
        </div>
      )}
    </nav>
  );
}

export default memo(Navbar);
