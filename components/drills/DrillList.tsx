'use client';

import Link from 'next/link';
import { INK, beanColor, clock } from './chart';
import { DrillTitle } from './DrillTitle';
import { DRILLS, drillsByConcept, type Drill } from '@/lib/drills/catalog';
import { useProgress, type DrillProgress } from '@/lib/drills/progress';

// Each drill's band takes the bean color from its moment in the roast, so the page
// browns as you go down, the way the beans do.
const BAND_TEMPS = [295, 301, 308, 314, 320, 327, 333, 339, 346, 352]; // beanColor tops out at 352°F
export const bandColor = (i: number) => beanColor(BAND_TEMPS[i] ?? BAND_TEMPS[BAND_TEMPS.length - 1]);

// Concept groups, each with the course position of its first drill (for the band colors).
let position = 0;
export const groups = drillsByConcept().map((group) => {
  const first = position;
  position += group.drills.length;
  return { ...group, first };
});

export function status(p: DrillProgress | undefined, drill: Drill) {
  if (!p || p.tries === 0) return { text: 'Not tried yet', done: false };
  const tries = p.tries === 1 ? '1 try' : `${p.tries} tries`;
  if (p.passed) return { text: `Done. ${tries}`, done: true };
  // A phases or probe drill records wrong answers, not seconds.
  if (drill.try.kind === 'phases' || drill.try.kind === 'probe') return { text: `${tries}. Best: ${drill.try.stops - (p.bestOffBy ?? drill.try.stops)} of ${drill.try.stops} right`, done: false };
  // A stall drill records how far the lowest rate fell short of its floor, in tenths of a °F/min.
  if (drill.try.kind === 'stall' && p.bestOffBy !== null) return { text: `${tries}. Best: lowest rate ${(drill.try.floor - p.bestOffBy / 10).toFixed(1)}°F/min`, done: false };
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

      <div className="flex flex-1 flex-col">
        {groups.map(({ concept, drills, first }) => {
          const groupDone = drills.filter((d) => progress[d.id]?.passed).length;
          return (
            <section key={concept.id} aria-labelledby={`concept-${concept.id}`} className="flex flex-1 flex-col">
              {/* The heading takes the color of the group's first drill, so it reads as part of that band. */}
              <header className="pt-8" style={{ backgroundColor: bandColor(first) }}>
                <div className="mx-auto w-full max-w-xl px-6"><div className="border-t-[3px] pt-4" style={{ borderColor: INK }}>
                  <div className="flex items-baseline justify-between gap-4">
                    <h2 id={`concept-${concept.id}`} className="text-xl font-semibold leading-tight">{concept.title}</h2>
                    <span className="shrink-0 text-base tabular-nums opacity-80">{groupDone} of {drills.length}</span>
                  </div>
                  <p className="mt-2 max-w-[40ch] text-base leading-snug opacity-80">{concept.summary}</p>
                </div></div>
              </header>
              <ol className="flex flex-1 flex-col">
                {drills.map((drill, j) => {
                  const s = status(progress[drill.id], drill);
                  return (
                    <li key={drill.id} className="flex flex-1" style={{ backgroundColor: bandColor(first + j) }}>
                      <Link
                        href={`/drills/${drill.id}`}
                        transitionTypes={['nav-forward']}
                        className="group mx-auto flex w-full max-w-xl items-start gap-5 px-6 py-8 outline-offset-[-6px] focus-visible:outline-3"
                        style={{ outlineColor: INK }}
                      >
                        <span
                          aria-hidden="true"
                          className="mt-2 size-5 shrink-0 rounded-full border-[3px] transition-transform group-hover:scale-110"
                          style={{ borderColor: INK, backgroundColor: s.done ? INK : 'transparent' }}
                        />
                        <span className="flex-1">
                          <DrillTitle id={drill.id} className="block text-[2rem] font-semibold leading-tight tracking-tight">{drill.title}</DrillTitle>
                          <span className="mt-2 block max-w-[34ch] text-lg leading-snug">{drill.summary}</span>
                          <span className="mt-4 block text-base tabular-nums opacity-80">{s.text}</span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ol>
            </section>
          );
        })}
      </div>
    </main>
  );
}
