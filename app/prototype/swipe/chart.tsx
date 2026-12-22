import { useEffect, useRef, useState } from 'react';

// Shared by the Watch and Try screens so both look like the same roast.
export const INK = '#231c10';
export const BEAN_X = 0.7; // where the bean sits across the chart

export const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
export const clock = (minute: number) => {
  const s = Math.round(minute * 60);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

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

export type Point = { minute: number; temp: number };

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

export function Mark({ x, y, label, color, opacity = 1 }: { x: number; y: number; label: string; color: string; opacity?: number }) {
  return (
    <g opacity={opacity} transform={`translate(${x} ${y})`}>
      <circle r={8} fill={color} stroke={INK} strokeWidth={4} />
      <text y={32} textAnchor="middle" fontSize={16} fontWeight={600} fill={INK}>{label}</text>
    </g>
  );
}
