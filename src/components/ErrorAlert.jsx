export default function ErrorAlert({ message, onRetry, onDismiss }) {
  if (!message) return null;

  const isDemo = message.includes('demo data');
  const lines  = message.split('\n').filter(Boolean);

  return (
    <>
      {/* Backdrop */}
      <div className="fixed inset-0 z-50 bg-ink/30" onClick={onDismiss} />

      {/* Card */}
      <div
        className="fixed z-50 left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2
                   w-[clamp(300px,90vw,480px)]
                   bg-white border-3 border-ink shadow-[8px_8px_0px_0px_#0A0A0A]"
        role="alertdialog"
        aria-modal="true"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className={`border-b-3 border-ink px-5 py-3 flex items-center justify-between
                        ${isDemo ? 'bg-yellow' : 'bg-red'}`}>
          <span className={`font-black text-sm tracking-wider ${isDemo ? 'text-ink' : 'text-white'}`}>
            {isDemo ? '⚠ DEMO DATA' : '✕ LOOKUP FAILED'}
          </span>
          <button
            onClick={onDismiss}
            className={`w-7 h-7 flex items-center justify-center border-2 font-black text-xs
                       transition-colors
                       ${isDemo
                         ? 'border-ink/30 text-ink hover:bg-ink/10'
                         : 'border-white/40 text-white hover:bg-white/20'}`}
            aria-label="Dismiss"
          >✕</button>
        </div>

        {/* Body */}
        <div className="px-5 py-5">
          {lines.map((line, i) => (
            <p key={i} className={`text-ink text-sm leading-relaxed ${i > 0 ? 'mt-2 font-black text-blue' : 'font-semibold'}`}>
              {line}
            </p>
          ))}

          {/* Actions */}
          <div className="flex gap-3 mt-5">
            <button
              onClick={onRetry}
              className="flex-1 bg-blue text-white font-black text-sm border-3 border-ink
                         shadow-neo px-4 py-2.5
                         hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none
                         active:translate-x-[4px] active:translate-y-[4px] active:shadow-none
                         transition-all duration-100"
            >
              ↺ Try again
            </button>
            <button
              onClick={onDismiss}
              className="flex-1 bg-white text-ink font-black text-sm border-3 border-ink
                         shadow-neo px-4 py-2.5
                         hover:bg-yellow hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none
                         active:translate-x-[4px] active:translate-y-[4px] active:shadow-none
                         transition-all duration-100"
            >
              {isDemo ? 'View demo anyway' : 'Dismiss'}
            </button>
          </div>
        </div>

        {/* Footer hint */}
        <div className="border-t-3 border-ink px-5 py-2.5 bg-cream">
          <p className="text-xs text-ink/50 font-medium">
            Demo flights: <span className="font-bold text-ink">AA 257 · UA 89 · DL 402 · BA 112</span>
          </p>
        </div>
      </div>
    </>
  );
}
