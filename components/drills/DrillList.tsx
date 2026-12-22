'use client';

import Link from 'next/link';
import { INK, beanColor, clock } from './chart';
import { DRILLS } from '@/lib/drills/catalog';
import { useProgress, type DrillProgress } from '@/lib/drills/progress';

// Each drill's band takes the bean color from its moment in the roast, so the page
// browns as you go down, the way the beans do.
const BAND_TEMPS = [318, 334, 352];

function status(p: DrillProgress | undefined) {
  if (!p || p.tries === 0) return { text: 'Not tried yet', done: false };
  const tries = p.tries === 1 ? '1 try' : `${p.tries} tries`;
  if (p.passed) return { text: `Done. ${tries}`, done: true };
  if (p.bestOffBy === null || p.bestOffBy >= 999) return { text: `${tries}. Not there yet`, done: false };
  return { text: `${tries}. Closest: ${clock(p.bestOffBy / 60)} off`, done: false };
}

export function DrillList() {
  const progress = useProgress();
  const done = DRILLS.filter((d) => progress[d.id]?.passed).length;

  return (
    <main className="flex min-h-dvh flex-col" style={{ color: INK, backgroundColor: beanColor(295) }}>
      <header className="mx-auto w-full max-w-xl px-6 pb-10 pt-10">
        <h1 className="text-6xl font-semibold leading-none tracking-tight">Rise</h1>
        <p className="mt-4 max-w-[30ch] text-xl leading-snug">
          Short roasting drills. Watch how a roast goes wrong, then fix it yourself.
        </p>
        <p className="mt-6 text-lg tabular-nums">{done} of {DRILLS.length} done</p>
      </header>

      <ol className="flex flex-1 flex-col">
        {DRILLS.map((drill, i) => {
          const s = status(progress[drill.id]);
          return (
            <li key={drill.id} className="flex flex-1" style={{ backgroundColor: beanColor(BAND_TEMPS[i] ?? 352) }}>
              <Link
                href={`/drills/${drill.id}`}
                className="group mx-auto flex w-full max-w-xl items-start gap-5 px-6 py-8 outline-offset-[-6px] focus-visible:outline-3"
                style={{ outlineColor: INK }}
              >
                <span
                  aria-hidden="true"
                  className="mt-2 size-5 shrink-0 rounded-full border-[3px] transition-transform group-hover:scale-110"
                  style={{ borderColor: INK, backgroundColor: s.done ? INK : 'transparent' }}
                />
                <span className="flex-1">
                  <span className="block text-[2rem] font-semibold leading-tight tracking-tight">{drill.title}</span>
                  <span className="mt-2 block max-w-[34ch] text-lg leading-snug">{drill.summary}</span>
                  <span className="mt-4 block text-base tabular-nums opacity-80">{s.text}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </main>
  );
}
