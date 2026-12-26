import { useEffect, useRef, useState } from 'react';
import type { Point } from '@/lib/drills/sim';

// Shared by the Watch and Try screens so both look like the same roast.
export const INK = '#231c10';
export const BEAN_X = 0.7; // where the bean sits across the chart

export const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
export const clock = (minute: number) => {
  const s = Math.round(minute * 60);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

// Bean color by temperature. All stops are light enough for dark ink.
const COLORS: [number, [number, number, number]][] = [
  [295, [244, 236, 220]],
  [318, [239, 219, 178]],
  [332, [226, 184, 132]],
  [352, [205, 150, 104]],
];

export function beanColor(temp: number): string {
  let i = 1;
  while (i < COLORS.length - 1 && temp > COLORS[i][0]) i++;
  const [t0, a] = COLORS[i - 1];
  const [t1, b] = COLORS[i];
  const k = Math.min(1, Math.max(0, (temp - t0) / (t1 - t0)));
  return `rgb(${a.map((v, c) => Math.round(v + (b[c] - v) * k)).join(' ')})`;
}

export function useChartSize() {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 390, height: 300 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      setSize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, size] as const;
}

export const stepWidthFor = (width: number) => clamp(width * 0.33, 105, 220);

export function tempScale(height: number, low = 285, high = 375) {
  return (t: number) => height - 24 - ((t - low) / (high - low)) * (height - 56);
}

export type { Point };

export function pointsPath(points: Point[], x: (m: number) => number, y: (t: number) => number): string {
  if (points.length === 0) return '';
  return `M${points.map((p) => `${x(p.minute).toFixed(1)},${y(p.temp).toFixed(1)}`).join('L')}`;
}

export function Bean({ x, y, color }: { x: number; y: number; color: string }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(-28)`}>
      <ellipse rx={23} ry={16} fill={INK} />
      <path d="M-21 1C-10 -8 8 9 21 -1" fill="none" stroke={color} strokeWidth={3} />
    </g>
  );
}

export function Mark({ x, y, label, color, opacity = 1, above = false }: { x: number; y: number; label: string; color: string; opacity?: number; above?: boolean }) {
  return (
    <g opacity={opacity} transform={`translate(${x} ${y})`}>
      <circle r={8} fill={color} stroke={INK} strokeWidth={4} />
      <text y={above ? -18 : 32} textAnchor="middle" fontSize={16} fontWeight={600} fill={INK}>{label}</text>
    </g>
  );
}

// Whole-roast view: 0-12.5 minutes across, 200-420°F up.
export const ROAST_MINUTES = 12.5;
export function roastScale(width: number, height: number) {
  return {
    x: (m: number) => 20 + (m / ROAST_MINUTES) * (width - 40),
    y: tempScale(height, 200, 420),
  };
}

// The first-crack window to aim for, as a soft band with its label.
export function TargetBand({ from, to, x, height, label = 'target' }: { from: number; to: number; x: (m: number) => number; height: number; label?: string }) {
  return (
    <g>
      <rect x={x(from)} y={8} width={x(to) - x(from)} height={height - 16} fill={INK} opacity={0.08} rx={6} />
      <text x={(x(from) + x(to)) / 2} y={28} textAnchor="middle" fontSize={14} fill={INK}>{label}</text>
    </g>
  );
}

// A small labelled tick along the time axis, for orientation.
export function MinuteTicks({ x, height, minutes }: { x: (m: number) => number; height: number; minutes: number[] }) {
  return (
    <g fill={INK} fontSize={13} opacity={0.7}>
      {minutes.map((m) => <text key={m} x={x(m)} y={height - 4} textAnchor="middle">{m} min</text>)}
    </g>
  );
}

// Rate of rise, drawn in the lower half of a roast chart on its own scale (0 to 50°F/min).
export const ROR_MAX = 50;
export function rorScale(height: number) {
  return (v: number) => height - 30 - (clamp(v, 0, ROR_MAX) / ROR_MAX) * (height * 0.5);
}

export function RorCurve({ points, x, height, label = 'rate of rise', opacity = 1 }: {
  points: Point[]; x: (m: number) => number; height: number; label?: string; opacity?: number;
}) {
  if (points.length < 2) return null;
  const y = rorScale(height);
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${x(p.minute).toFixed(1)},${y(p.temp).toFixed(1)}`).join(' ');
  const top = points.reduce((a, b) => (b.temp > a.temp ? b : a), points[0]);
  return (
    <g opacity={opacity}>
      <line x1={x(0)} x2={x(13)} y1={y(0)} y2={y(0)} stroke={INK} strokeOpacity={0.15} strokeWidth={1.5} />
      <path d={d} fill="none" stroke={INK} strokeWidth={3} strokeDasharray="10 5" strokeLinecap="round" strokeLinejoin="round" />
      <text x={x(top.minute) + 12} y={y(top.temp) + 4} fontSize={14} fill={INK}>{label}</text>
    </g>
  );
}

// Air from a roast log, as steps along the bottom of a roast chart on its own scale (0 to 100%),
// each labelled with its setting.
export function airScale(height: number) {
  return (v: number) => height - 30 - (clamp(v, 0, 100) / 100) * (height * 0.3);
}
export function AirTrack({ steps, end, x, height, upTo = Infinity }: {
  steps: [number, number][]; end: number; x: (m: number) => number; height: number; upTo?: number;
}) {
  const y = airScale(height);
  const shown = steps.filter(([m]) => m <= Math.min(end, upTo));
  if (shown.length === 0) return null;
  const last = Math.min(end, upTo);
  let d = '';
  shown.forEach(([m, v], i) => {
    d += `${i ? 'L' : 'M'}${x(m).toFixed(1)},${y(v).toFixed(1)} `;
    const next = shown[i + 1]?.[0] ?? last;
    d += `L${x(next).toFixed(1)},${y(v).toFixed(1)} `;
  });
  return (
    <g>
      <line x1={x(0)} x2={x(last)} y1={y(0)} y2={y(0)} stroke={INK} strokeOpacity={0.15} strokeWidth={1.5} />
      <path d={d} fill="none" stroke={INK} strokeWidth={3} strokeLinejoin="round" />
      {shown.map(([m, v], i) => {
        // Label each step at its middle, clear of the curve's early dip; a short last step gets its
        // label tucked in at its end instead.
        const next = shown[i + 1]?.[0] ?? last;
        const short = x(next) - x(m) < 60;
        if (short && i < shown.length - 1) return null;
        return (
          <text key={m} x={short ? x(next) : (x(m) + x(next)) / 2} y={y(v) - 7} fontSize={14} fill={INK} textAnchor={short ? 'end' : 'middle'}>
            {i === 0 ? `air ${v}%` : `${v}%`}
          </text>
        );
      })}
    </g>
  );
}
