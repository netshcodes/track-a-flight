/**
 * Header for the fleet map. The map itself has no details panel or sheet here, so this
 * bar is the only chrome: back to search, plus the hint that planes are clickable.
 */
export default function FleetBar({ onBack, demo }) {
  return (
    <nav className="absolute top-0 left-0 right-0 z-30 h-[60px] flex items-center gap-3 px-4
                    bg-cream border-b-3 border-ink shadow-[0_3px_0_#0A0A0A]">
      <button
        onClick={onBack}
        className="flex-shrink-0 w-9 h-9 flex items-center justify-center
                   border-3 border-ink shadow-neo-sm bg-white font-black text-ink
                   hover:bg-yellow hover:shadow-none hover:translate-x-[2px] hover:translate-y-[2px]
                   transition-all duration-100"
        title="Back to search"
      >←</button>

      <span className="font-black tracking-[2px] text-sm text-ink uppercase">All flights</span>

      {demo && (
        <span className="font-black text-[10px] tracking-[1.5px] uppercase border-2 border-ink
                         bg-yellow text-ink px-2 py-0.5">
          Demo mode
        </span>
      )}

      <span className="ml-auto text-[10px] font-bold tracking-wider text-ink/40 hidden sm:block">
        Tap a plane to inspect
      </span>
    </nav>
  );
}
