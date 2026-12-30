'use client';

import Image from 'next/image';
import Link from 'next/link';
import { INK, beanColor, clock } from './chart';
import { DrillTitle } from './DrillTitle';
import { FeedbackLink } from './Feedback';
import { DRILLS, drillsByConcept, type Drill } from '@/lib/drills/catalog';
import { useProgress, type DrillProgress, type Progress } from '@/lib/drills/progress';

// Each drill takes the bean color from its moment in the roast, so the course browns as it
// goes, the way the beans do.
const BAND_TEMPS = [295, 301, 306, 312, 318, 323, 329, 335, 340, 346, 352]; // beanColor tops out at 352°F
const bandColor = (i: number) => beanColor(BAND_TEMPS[i] ?? BAND_TEMPS[BAND_TEMPS.length - 1]);
const GROUND = beanColor(295);

// Concept groups, each with the course position of its first drill (for the colors).
let position = 0;
const groups = drillsByConcept().map((group) => {
  const first = position;
  position += group.drills.length;
  return { ...group, first };
});

function status(p: DrillProgress | undefined, drill: Drill) {
  if (!p || p.tries === 0) return { text: 'Not tried yet', short: 'New', done: false };
  const tries = p.tries === 1 ? '1 try' : `${p.tries} tries`;
  if (p.passed) return { text: `Done. ${tries}`, short: 'Done', done: true };
  // A phases or probe drill records wrong answers, not seconds.
  if (drill.try.kind === 'phases' || drill.try.kind === 'probe') return { text: `${tries}. Best: ${drill.try.stops - (p.bestOffBy ?? drill.try.stops)} of ${drill.try.stops} right`, short: tries, done: false };
  // A quiz records wrong answers too.
  if (drill.try.kind === 'quiz') return { text: `${tries}. Best: ${drill.try.questions.length - (p.bestOffBy ?? drill.try.questions.length)} of ${drill.try.questions.length} right`, short: tries, done: false };
  // A stall drill records how far the lowest rate fell short of its floor, in tenths of a °F/min.
  if (drill.try.kind === 'stall' && p.bestOffBy !== null) return { text: `${tries}. Best: lowest rate ${(drill.try.floor - p.bestOffBy / 10).toFixed(1)}°F/min`, short: tries, done: false };
  if (p.bestOffBy === null || p.bestOffBy >= 999) return { text: `${tries}. Not there yet`, short: tries, done: false };
  return { text: `${tries}. Closest: ${clock(p.bestOffBy / 60)} off`, short: tries, done: false };
}

// Ten segments, one per drill in its color, filled in once done.
function RoastBar({ progress }: { progress: Progress }) {
  return (
    <div className="flex gap-1.5" aria-hidden="true">
      {DRILLS.map((d, i) => (
        <span key={d.id} className="h-3 flex-1 rounded-full border-2" style={{ borderColor: INK, backgroundColor: progress[d.id]?.passed ? INK : bandColor(i) }} />
      ))}
    </div>
  );
}

function Dot({ done }: { done: boolean }) {
  return <span aria-hidden="true" className="block size-4 shrink-0 rounded-full border-[3px]" style={{ borderColor: INK, backgroundColor: done ? INK : 'transparent' }} />;
}

// The first drill not yet done, with a button to start it. Its title is the one that glides into
// the drill, so the list row for the same drill doesn't carry it too.
function UpNext({ drill, progress }: { drill: Drill | undefined; progress: Progress }) {
  if (!drill) {
    return (
      <div className="rounded-2xl border-[3px] p-5" style={{ borderColor: INK }}>
        <p className="text-[2rem] font-semibold leading-tight tracking-tight">All {DRILLS.length} done</p>
        <p className="mt-2 text-lg leading-snug">Pick any drill to roast it again.</p>
      </div>
    );
  }
  const i = DRILLS.indexOf(drill);
  const s = status(progress[drill.id], drill);
  return (
    <Link
      href={`/drills/${drill.id}`}
      transitionTypes={['nav-forward']}
      className="block rounded-2xl border-[3px] p-5 outline-offset-4 focus-visible:outline-3 md:flex md:items-end md:gap-8 md:p-6"
      style={{ borderColor: INK, outlineColor: INK, backgroundColor: bandColor(i) }}
    >
      <span className="block md:flex-1">
        <span className="block text-base font-semibold uppercase tracking-wide opacity-80">Up next</span>
        <DrillTitle id={drill.id} className="mt-2 block text-[2rem] font-semibold leading-tight tracking-tight">{drill.title}</DrillTitle>
        <span className="mt-2 block max-w-[46ch] text-lg leading-snug">{drill.summary}</span>
      </span>
      <span className="mt-5 flex items-center justify-between gap-4 md:mt-0 md:flex-col md:items-end">
        <span className="text-base tabular-nums opacity-80">{s.text}</span>
        <span className="rounded-lg px-5 py-2.5 text-lg font-semibold" style={{ backgroundColor: INK, color: bandColor(i) }}>Start</span>
      </span>
    </Link>
  );
}

// Phones: a quick list, one line per drill. Wide screens: the three concepts side by side as
// columns of cards, with each drill's summary. One set of elements serves both.
export function DrillList() {
  const progress = useProgress();
  const done = DRILLS.filter((d) => progress[d.id]?.passed).length;
  const next = DRILLS.find((d) => !progress[d.id]?.passed);

  return (
    <main className="min-h-dvh" style={{ color: INK, backgroundColor: GROUND }}>
      <div className="md:mx-auto md:max-w-6xl">
        <header className="mx-auto max-w-xl px-6 pb-6 pt-8 md:flex md:max-w-none md:items-end md:justify-between md:gap-10 md:pb-8 md:pt-12">
          <div>
            <h1 className="flex items-center gap-3 text-5xl font-semibold leading-none tracking-tight md:gap-4 md:text-7xl">
              {/* The icon is decoration here: the name next to it says the same. */}
              <Image src="/icon-192.png" alt="" width={192} height={192} priority className="size-13 shrink-0 md:size-19" />
              RoastDojo
            </h1>
            <p className="mt-3 max-w-[36ch] text-lg leading-snug md:text-xl">Practice common roasting scenarios, one short drill at a time.</p>
            {/* Sets expectations for early visitors, and asks them in. */}
            <p className="mt-2 max-w-[44ch] text-base leading-snug opacity-80">
              Early version, built on real roasts from one machine.{' '}
              <FeedbackLink kind="feedback" page="home-note" className="underline decoration-2 underline-offset-2">Tell us what you think</FeedbackLink>
            </p>
          </div>
          <div className="mt-5 md:mt-0 md:w-80 md:shrink-0">
            <RoastBar progress={progress} />
            <p className="mt-2 text-base tabular-nums opacity-80 md:text-right">{done} of {DRILLS.length} done</p>
          </div>
        </header>

        <div className="mx-auto max-w-xl px-6 md:max-w-none"><UpNext drill={next} progress={progress} /></div>

        <div className="mt-8 md:grid md:grid-cols-3 md:gap-5 md:px-6 md:pb-10">
          {groups.map(({ concept, drills, first }) => {
            const groupDone = drills.filter((d) => progress[d.id]?.passed).length;
            return (
              <section key={concept.id} aria-labelledby={`concept-${concept.id}`}>
                {/* On a phone the heading takes its group's first color, so it reads as part of that band. */}
                <div className="px-6 pt-5 md:!bg-transparent md:px-0 md:pt-0" style={{ backgroundColor: bandColor(first) }}>
                  <div className="mx-auto max-w-xl border-t-[3px] pb-1 pt-3 md:max-w-none md:pb-2" style={{ borderColor: INK }}>
                    <div className="flex items-baseline justify-between gap-4">
                      <h2 id={`concept-${concept.id}`} className="text-lg font-semibold leading-tight">{concept.title}</h2>
                      <span className="shrink-0 text-base tabular-nums opacity-80">{groupDone} of {drills.length}</span>
                    </div>
                    <p className="mt-1 hidden text-base leading-snug opacity-80 md:block">{concept.summary}</p>
                  </div>
                </div>
                <ol className="md:flex md:flex-col md:gap-3 md:pt-2">
                  {drills.map((drill, j) => {
                    const s = status(progress[drill.id], drill);
                    const title = <span className="text-xl font-semibold leading-tight md:block md:text-2xl md:tracking-tight">{drill.title}</span>;
                    return (
                      // Phones: the band runs edge to edge and the row sits centered in it. Wide screens: the card carries the color.
                      <li key={drill.id} className="md:!bg-transparent" style={{ backgroundColor: bandColor(first + j), ['--band' as string]: bandColor(first + j) }}>
                        <Link
                          href={`/drills/${drill.id}`}
                          transitionTypes={['nav-forward']}
                          className="group mx-auto flex max-w-xl items-center gap-4 px-6 py-3.5 outline-offset-[-6px] focus-visible:outline-3 md:h-full md:max-w-none md:items-start md:rounded-2xl md:border-[3px] md:bg-[var(--band)] md:px-5 md:py-4 md:outline-offset-2"
                          style={{ borderColor: INK, outlineColor: INK }}
                        >
                          <span className="md:mt-2"><Dot done={s.done} /></span>
                          <span className="flex-1">
                            {drill === next ? title : <DrillTitle id={drill.id} className="inline md:block">{title}</DrillTitle>}
                            <span className="mt-1 hidden text-base leading-snug opacity-80 md:block">{drill.summary}</span>
                            <span className="mt-2 hidden text-base tabular-nums opacity-80 md:block">{s.text}</span>
                          </span>
                          <span className="text-base tabular-nums opacity-80 md:hidden">{s.short}</span>
                          <span aria-hidden="true" className="text-xl transition-transform group-hover:translate-x-0.5 md:hidden">›</span>
                        </Link>
                      </li>
                    );
                  })}
                </ol>
              </section>
            );
          })}
        </div>

        <footer className="mx-auto max-w-xl px-6 pb-12 pt-8 md:max-w-none md:pt-0">
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-base opacity-80">
            <Link href="/about" transitionTypes={['nav-forward']} className="underline decoration-2 underline-offset-2">About & sources</Link>
            <FeedbackLink kind="feedback" page="home" className="underline decoration-2 underline-offset-2">Send feedback</FeedbackLink>
            <FeedbackLink kind="suggestion" page="home" className="underline decoration-2 underline-offset-2">Suggest a drill or idea</FeedbackLink>
          </div>
          <p className="mt-4 max-w-[60ch] text-sm leading-snug opacity-70">
            An educational simulation, not instructions for your roaster. Follow your roaster’s manual and safety guidance.
          </p>
        </footer>
      </div>
    </main>
  );
}
