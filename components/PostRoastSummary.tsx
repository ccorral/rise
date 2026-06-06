'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { loadRoastById, type SavedRoast } from '@/lib/storage/roasts';
import { getBrowningState } from '@/lib/color/browning';
import { BeanIcon } from './BeanIcon';

function fmt(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

interface ScoreBarProps {
  label: string;
  score: number;
  max: number;
}

function ScoreBar({ label, score, max }: ScoreBarProps) {
  return (
    <div className="flex items-center gap-3">
      <span className="text-sm text-stone-600 w-32 shrink-0">{label}</span>
      <div className="flex-1 bg-stone-100 rounded-full h-2 overflow-hidden">
        <div
          className="h-full bg-amber-600 rounded-full transition-all"
          style={{ width: `${(score / max) * 100}%` }}
        />
      </div>
      <span className="text-sm font-mono text-stone-800 w-12 text-right">{score}/{max}</span>
    </div>
  );
}

interface PostRoastSummaryProps {
  roastId: string;
}

export function PostRoastSummary({ roastId }: PostRoastSummaryProps) {
  const [roast, setRoast] = useState<SavedRoast | null>(null);

  useEffect(() => {
    const r = loadRoastById(roastId);
    setRoast(r ?? null);
  }, [roastId]);

  if (!roast) {
    return (
      <div className="min-h-screen bg-stone-50 flex items-center justify-center">
        <p className="text-stone-500">Roast not found.</p>
      </div>
    );
  }

  const finalBrowningIndex = roast.curve[roast.curve.length - 1]?.browningIndex ?? 0;
  const color = getBrowningState(finalBrowningIndex, 0);
  const devTime = roast.firstCrackTime !== null
    ? roast.totalTime - roast.firstCrackTime
    : null;

  return (
    <div className="min-h-screen bg-stone-50 p-6 md:p-12">
      <div className="max-w-2xl mx-auto flex flex-col gap-8">

        <div>
          <Link href="/" className="text-sm text-stone-400 hover:text-stone-600 transition-colors">← New Roast</Link>
          <h1 className="mt-3 text-2xl font-bold text-stone-900">Roast Complete</h1>
          <p className="text-stone-500">{roast.beanName}</p>
        </div>

        {/* Score */}
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-stone-100 flex flex-col items-center gap-2">
          <div className="text-6xl font-bold text-amber-700">{roast.score.total}</div>
          <div className="text-stone-500 text-sm">/ 100</div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: 'Total Time', value: fmt(roast.totalTime) },
            { label: 'Final Temp', value: `${Math.round(roast.finalBeanTemp)}°F` },
            { label: 'Roast Level', value: roast.roastLevel },
            { label: 'Dev Time', value: devTime !== null ? fmt(devTime) : '—' },
          ].map(({ label, value }) => (
            <div key={label} className="bg-white rounded-xl p-3 shadow-sm border border-stone-100 text-center">
              <div className="font-mono font-semibold text-stone-900">{value}</div>
              <div className="text-xs text-stone-500 mt-0.5">{label}</div>
            </div>
          ))}
        </div>

        {/* Color */}
        <div className="bg-white rounded-2xl p-5 shadow-sm border border-stone-100 flex items-center gap-5">
          <BeanIcon size={56} hex={color.hex} lightHex={color.lightHex} darkHex={color.darkHex} variance={0} label={color.label} agtron={color.agtron} />
          <div>
            <div className="font-semibold text-stone-900">{color.label}</div>
            <div className="text-sm text-stone-500">Hover the bean to see Agtron score</div>
          </div>
        </div>

        {/* Score breakdown */}
        <div className="bg-white rounded-2xl p-5 shadow-sm border border-stone-100 flex flex-col gap-4">
          <h2 className="font-semibold text-stone-800">Score Breakdown</h2>
          <ScoreBar label="Accuracy" score={roast.score.accuracy} max={30} />
          <ScoreBar label="Smoothness" score={roast.score.smoothness} max={20} />
          <ScoreBar label="Development" score={roast.score.development} max={20} />
          <ScoreBar label="Decision Quality" score={roast.score.decision} max={20} />
          <ScoreBar label="Bonus" score={roast.score.bonus} max={10} />
        </div>

        {/* Feedback */}
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5">
          <h2 className="font-semibold text-amber-900 mb-2">Feedback</h2>
          <p className="text-amber-800 text-sm leading-relaxed">{roast.feedback}</p>
        </div>

        {/* Actions */}
        <div className="flex gap-3">
          <Link href={`/roast?bean=${roast.beanId}`} className="flex-1 text-center px-5 py-2.5 bg-amber-700 hover:bg-amber-800 text-white font-semibold rounded-xl transition-colors">
            Roast Again
          </Link>
          <Link href="/history" className="flex-1 text-center px-5 py-2.5 bg-stone-200 hover:bg-stone-300 text-stone-800 font-medium rounded-xl transition-colors">
            History
          </Link>
        </div>

      </div>
    </div>
  );
}
