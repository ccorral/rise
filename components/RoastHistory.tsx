'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { loadAllRoasts, deleteRoast, type SavedRoast } from '@/lib/storage/roasts';
import { getBrowningState } from '@/lib/color/browning';
import { BeanIcon } from './BeanIcon';

function fmt(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function RoastHistory() {
  const [roasts, setRoasts] = useState<SavedRoast[]>([]);

  useEffect(() => {
    setRoasts(loadAllRoasts());
  }, []);

  const handleDelete = (id: string) => {
    deleteRoast(id);
    setRoasts(loadAllRoasts());
  };

  return (
    <div className="min-h-screen bg-stone-50 p-6 md:p-12">
      <div className="max-w-3xl mx-auto">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <Link href="/" className="text-sm text-stone-400 hover:text-stone-600 transition-colors">← Home</Link>
            <h1 className="mt-2 text-2xl font-bold text-stone-900">Roast History</h1>
          </div>
          <span className="text-sm text-stone-400">{roasts.length} roast{roasts.length !== 1 ? 's' : ''}</span>
        </div>

        {roasts.length === 0 ? (
          <div className="text-center py-20 text-stone-400">
            <p className="text-lg">No roasts yet.</p>
            <Link href="/" className="mt-3 inline-block text-amber-700 underline underline-offset-2 text-sm">
              Start your first roast
            </Link>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {roasts.map((roast) => {
              const finalBrowningIndex = roast.curve[roast.curve.length - 1]?.browningIndex ?? 0;
              const color = getBrowningState(finalBrowningIndex, 0);
              return (
                <div key={roast.id} className="bg-white rounded-2xl p-4 shadow-sm border border-stone-100 flex items-center gap-4">
                  <BeanIcon
                    size={36}
                    hex={color.hex}
                    lightHex={color.lightHex}
                    darkHex={color.darkHex}
                    variance={0}
                    label={color.label}
                    agtron={color.agtron}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-stone-900 truncate">{roast.beanName}</div>
                    <div className="text-xs text-stone-500">
                      {roast.roastLevel} · {fmt(roast.totalTime)} · {new Date(roast.timestamp).toLocaleDateString()}
                    </div>
                  </div>
                  <div className="text-xl font-bold text-amber-700 w-12 text-right">{roast.score.total}</div>
                  <div className="flex gap-2">
                    <Link
                      href={`/roast/${roast.id}`}
                      className="text-xs text-stone-500 hover:text-stone-800 underline underline-offset-2 transition-colors"
                    >
                      View
                    </Link>
                    <button
                      onClick={() => handleDelete(roast.id)}
                      className="text-xs text-red-400 hover:text-red-700 transition-colors"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
