'use client';

import Link from 'next/link';
import { INK, beanColor } from './chart';
import { bandColor, groups, status } from './DrillList';
import { DRILLS, type Drill } from '@/lib/drills/catalog';
import { useProgress, type Progress } from '@/lib/drills/progress';

// Temporary layout options for the home screen.

const shortStatus = (progress: Progress, drill: Drill) => {
  const p = progress[drill.id];
  if (!p || p.tries === 0) return 'New';
  if (p.passed) return 'Done';
  return p.tries === 1 ? '1 try' : `${p.tries} tries`;
};
const indexOf = (drill: Drill) => DRILLS.findIndex((d) => d.id === drill.id);

// Ten segments, one per drill, in the drill's bean color; filled once done.
function RoastBar({ progress }: { progress: Progress }) {
  return (
    <div className="flex gap-1.5" aria-hidden="true">
      {DRILLS.map((d, i) => {
        const done = progress[d.id]?.passed;
        return <span key={d.id} className="h-3 flex-1 rounded-full border-2" style={{ borderColor: INK, backgroundColor: done ? INK : bandColor(i) }} />;
      })}
    </div>
  );
}

function Dot({ done }: { done: boolean }) {
  return <span aria-hidden="true" className="block size-4 shrink-0 rounded-full border-[3px]" style={{ borderColor: INK, backgroundColor: done ? INK : 'transparent' }} />;
}

function Header({ progress, compact = false }: { progress: Progress; compact?: boolean }) {
  const done = DRILLS.filter((d) => progress[d.id]?.passed).length;
  return (
    <header className={`mx-auto w-full max-w-xl px-6 ${compact ? 'pb-6 pt-8' : 'pb-8 pt-10'}`}>
      <h1 className={`${compact ? 'text-5xl' : 'text-6xl'} font-semibold leading-none tracking-tight`}>Rise</h1>
      <p className="mt-3 max-w-[32ch] text-lg leading-snug">Short roasting drills. Watch how a roast goes wrong, then fix it yourself.</p>
      <div className="mt-5"><RoastBar progress={progress} /></div>
      <p className="mt-2 text-base tabular-nums opacity-80">{done} of {DRILLS.length} done</p>
    </header>
  );
}

// A: the same page, tightened. Each drill is one compact row; the status sits at the right.
function Compact({ progress }: { progress: Progress }) {
  return (
    <main className="min-h-dvh" style={{ color: INK, backgroundColor: beanColor(295) }}>
      <Header progress={progress} compact />
      {groups.map(({ concept, drills, first }) => (
        <section key={concept.id}>
          <div style={{ backgroundColor: bandColor(first) }}>
            <div className="mx-auto max-w-xl px-6 pt-5"><div className="flex items-baseline justify-between border-t-[3px] pb-1 pt-3" style={{ borderColor: INK }}>
              <h2 className="text-lg font-semibold">{concept.title}</h2>
              <span className="text-base tabular-nums opacity-80">{drills.filter((d) => progress[d.id]?.passed).length} of {drills.length}</span>
            </div></div>
          </div>
          {drills.map((d, j) => (
            <Link key={d.id} href={`/drills/${d.id}`} className="block" style={{ backgroundColor: bandColor(first + j) }}>
              <div className="mx-auto flex max-w-xl items-start gap-4 px-6 py-4">
                <span className="mt-2"><Dot done={!!progress[d.id]?.passed} /></span>
                <span className="flex-1">
                  <span className="block text-2xl font-semibold leading-tight tracking-tight">{d.title}</span>
                  <span className="mt-1 block text-base leading-snug opacity-80">{d.summary}</span>
                </span>
                <span className="mt-1.5 shrink-0 text-base tabular-nums opacity-80">{shortStatus(progress, d)}</span>
              </div>
            </Link>
          ))}
        </section>
      ))}
    </main>
  );
}

// B: what to do next, up top; the course below as a quick list of titles.
function NextUp({ progress }: { progress: Progress }) {
  const next = DRILLS.find((d) => !progress[d.id]?.passed) ?? DRILLS[0];
  const s = status(progress[next.id], next);
  return (
    <main className="min-h-dvh" style={{ color: INK, backgroundColor: beanColor(295) }}>
      <Header progress={progress} compact />
      <div className="mx-auto max-w-xl px-6">
        <Link href={`/drills/${next.id}`} className="block rounded-2xl border-[3px] p-5" style={{ borderColor: INK, backgroundColor: bandColor(indexOf(next)) }}>
          <span className="block text-base font-semibold uppercase tracking-wide opacity-80">Up next</span>
          <span className="mt-2 block text-[2rem] font-semibold leading-tight tracking-tight">{next.title}</span>
          <span className="mt-2 block text-lg leading-snug">{next.summary}</span>
          <span className="mt-5 flex items-center justify-between">
            <span className="text-base tabular-nums opacity-80">{s.text}</span>
            <span className="rounded-lg px-4 py-2.5 text-lg font-semibold" style={{ backgroundColor: INK, color: bandColor(indexOf(next)) }}>Start</span>
          </span>
        </Link>
      </div>
      <div className="mt-8">
        {groups.map(({ concept, drills, first }) => (
          <section key={concept.id}>
            <div style={{ backgroundColor: bandColor(first) }}>
              <div className="mx-auto max-w-xl px-6 pt-5"><h2 className="border-t-[3px] pb-1 pt-3 text-lg font-semibold" style={{ borderColor: INK }}>{concept.title}</h2></div>
            </div>
            {drills.map((d, j) => (
              <Link key={d.id} href={`/drills/${d.id}`} className="block" style={{ backgroundColor: bandColor(first + j) }}>
                <div className="mx-auto flex max-w-xl items-center gap-4 px-6 py-3.5">
                  <Dot done={!!progress[d.id]?.passed} />
                  <span className="flex-1 text-xl font-semibold leading-tight">{d.title}</span>
                  <span className="text-base tabular-nums opacity-80">{shortStatus(progress, d)}</span>
                  <span aria-hidden="true" className="text-xl">›</span>
                </div>
              </Link>
            ))}
          </section>
        ))}
      </div>
    </main>
  );
}

// C: a course map. On a wide screen the three concepts sit side by side as columns of cards;
// on a phone they stack, as in A.
function CourseMap({ progress }: { progress: Progress }) {
  return (
    <main className="min-h-dvh" style={{ color: INK, backgroundColor: beanColor(295) }}>
      <div className="md:mx-auto md:max-w-6xl">
        <div className="md:flex md:items-end md:justify-between md:px-6">
          <div className="md:hidden"><Header progress={progress} compact /></div>
          <header className="hidden w-full pb-8 pt-12 md:block">
            <div className="flex items-end justify-between gap-10">
              <div>
                <h1 className="text-7xl font-semibold leading-none tracking-tight">Rise</h1>
                <p className="mt-3 max-w-[36ch] text-xl leading-snug">Short roasting drills. Watch how a roast goes wrong, then fix it yourself.</p>
              </div>
              <div className="w-80 shrink-0"><RoastBar progress={progress} /><p className="mt-2 text-right text-base tabular-nums opacity-80">{DRILLS.filter((d) => progress[d.id]?.passed).length} of {DRILLS.length} done</p></div>
            </div>
          </header>
        </div>
        <div className="md:grid md:grid-cols-3 md:gap-5 md:px-6 md:pb-12">
          {groups.map(({ concept, drills, first }) => (
            <section key={concept.id} className="md:flex md:flex-col">
              <div className="px-6 pt-5 md:!bg-transparent md:px-0 md:pt-0" style={{ backgroundColor: bandColor(first) }}><div className="mx-auto max-w-xl md:max-w-none">
                <div className="border-t-[3px] pb-2 pt-3" style={{ borderColor: INK }}>
                  <h2 className="text-lg font-semibold">{concept.title}</h2>
                  <p className="mt-1 hidden text-base leading-snug opacity-80 md:block">{concept.summary}</p>
                </div>
              </div></div>
              <div className="md:flex md:flex-col md:gap-3 md:pt-2">
                {drills.map((d, j) => (
                  <Link key={d.id} href={`/drills/${d.id}`} className="block md:rounded-2xl md:border-[3px]" style={{ backgroundColor: bandColor(first + j), borderColor: INK }}>
                    <div className="mx-auto flex max-w-xl items-start gap-4 px-6 py-4 md:max-w-none md:px-5">
                      <span className="mt-2"><Dot done={!!progress[d.id]?.passed} /></span>
                      <span className="flex-1">
                        <span className="block text-2xl font-semibold leading-tight tracking-tight">{d.title}</span>
                        <span className="mt-1 block text-base leading-snug opacity-80">{d.summary}</span>
                        <span className="mt-2 block text-base tabular-nums opacity-80 md:block">{shortStatus(progress, d)}</span>
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </main>
  );
}

export function HomePreview({ variant }: { variant: string }) {
  const progress = useProgress();
  if (variant === 'next-up') return <NextUp progress={progress} />;
  if (variant === 'map') return <CourseMap progress={progress} />;
  return <Compact progress={progress} />;
}
