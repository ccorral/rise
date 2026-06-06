'use client';

import type { Controls } from '@/lib/physics/types';

interface SliderPanelProps {
  controls: Controls;
  onChange: (controls: Controls) => void;
  disabled?: boolean;
}

const SLIDERS = [
  { key: 'heat' as const, label: 'Heat', unit: '%', hint: 'Energy input. Changes take 5–10s to affect bean temp.' },
  { key: 'airflow' as const, label: 'Airflow', unit: '%', hint: 'Convection cooling & chaff removal. More immediate (~3s).' },
  { key: 'drum' as const, label: 'Drum Speed', unit: '%', hint: 'Bean tumbling. Affects conduction efficiency and evenness.' },
];

export function SliderPanel({ controls, onChange, disabled = false }: SliderPanelProps) {
  return (
    <div className="flex flex-col gap-4">
      {SLIDERS.map(({ key, label, unit, hint }) => (
        <div key={key} className="flex flex-col gap-1">
          <div className="flex items-center justify-between">
            <label className="text-sm font-medium text-stone-700 flex items-center gap-1.5">
              {label}
              <span className="group relative cursor-help">
                <span className="text-stone-400 text-xs">ⓘ</span>
                <span className="absolute bottom-full left-0 mb-2 w-56 px-2 py-1.5 bg-stone-900 text-stone-100 text-xs rounded shadow-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10 leading-snug">
                  {hint}
                </span>
              </span>
            </label>
            <span className="text-sm font-mono text-stone-900 w-10 text-right">
              {controls[key]}{unit}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={1}
            value={controls[key]}
            disabled={disabled}
            onChange={(e) => onChange({ ...controls, [key]: Number(e.target.value) })}
            className="w-full h-2 rounded-full appearance-none cursor-pointer accent-amber-700 disabled:opacity-40 disabled:cursor-not-allowed"
          />
        </div>
      ))}
    </div>
  );
}
