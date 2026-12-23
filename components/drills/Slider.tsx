import { INK } from './chart';

// A labelled slider in the drill style (see .drill-control in globals.css).
// Once it can't be changed, pass `locked` with the reason: it then shows a fixed value
// instead of a track, so it no longer looks like something you can drag.
export function Slider({ label, value, min, max, step = 1, unit, disabled, locked, onChange, ground }: {
  label: string; value: number; min: number; max: number; step?: number; unit: string;
  disabled?: boolean; locked?: string; onChange: (v: number) => void; ground: string;
}) {
  if (locked) {
    return (
      <div className="flex h-12 items-center gap-4">
        <span className="w-28 font-semibold leading-tight">{label}</span>
        <span className="flex flex-1 items-center gap-2 whitespace-nowrap text-base leading-tight opacity-75">
          <LockIcon />
          {locked}
        </span>
        <span className="w-14 text-right font-semibold tabular-nums">{value}{unit}</span>
      </div>
    );
  }
  const fill = ((value - min) / (max - min)) * 100;
  return (
    <label className="flex items-center gap-4">
      <span className="w-28 font-semibold leading-tight">{label}</span>
      <input
        type="range" min={min} max={max} step={step} value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-valuetext={`${value}${unit}`}
        style={{ '--fill': `${fill}%`, '--ink': INK, '--bg': ground } as React.CSSProperties}
        className="drill-control h-12 flex-1 cursor-pointer disabled:cursor-default"
      />
      <span className="w-14 text-right tabular-nums">{value}{unit}</span>
    </label>
  );
}

function LockIcon() {
  return (
    <svg width={16} height={16} viewBox="0 0 16 16" aria-hidden="true" className="shrink-0">
      <rect x={3} y={7} width={10} height={7} rx={1.5} fill="currentColor" />
      <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" fill="none" stroke="currentColor" strokeWidth={1.8} />
    </svg>
  );
}

export function NavButton({ children, onClick, primary, ground }: { children: React.ReactNode; onClick: () => void; primary?: boolean; ground: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`min-h-12 rounded-lg text-lg font-semibold outline-offset-2 focus-visible:outline-3 ${primary ? 'px-5' : ''}`}
      style={primary ? { backgroundColor: INK, color: ground } : undefined}
    >
      {children}
    </button>
  );
}
