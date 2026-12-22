import { INK } from './chart';

// A labelled slider in the drill style (see .drill-control in globals.css).
export function Slider({ label, value, min, max, step = 1, unit, disabled, onChange, ground }: {
  label: string; value: number; min: number; max: number; step?: number; unit: string;
  disabled?: boolean; onChange: (v: number) => void; ground: string;
}) {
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
