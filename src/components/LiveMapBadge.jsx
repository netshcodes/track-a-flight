/** Static corner badge marking the map as live. */
export default function LiveMapBadge() {
  return (
    <div className="absolute top-[68px] left-4 z-10 bg-yellow border-3 border-ink shadow-neo-sm px-3 py-1">
      <span className="font-black text-xs tracking-widest text-ink">LIVE MAP</span>
    </div>
  );
}
