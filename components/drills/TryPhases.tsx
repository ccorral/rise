'use client';

import { useEffect, useRef, useState } from 'react';
import { Bean, INK, Mark, MinuteTicks, TargetBand, beanColor, clock, pointsPath, roastScale, useChartSize } from './chart';
import { DrillTitle } from './DrillTitle';
import { RateDrill } from './Feedback';
import { NavButton } from './Slider';
import type { Drill, PhasesTry } from '@/lib/drills/catalog';
import { recordTry } from '@/lib/drills/progress';
import { CRACK_TEMP, landmarks, phaseAt, preheatFor, simulate, tempAt, type Landmarks, type Phase, type Run } from '@/lib/drills/sim';

// The roast plays at this pace and pauses at a few moments; at each, name the phase.
const MS_PER_MINUTE = 1200;
const MARGIN = 1 / 3; // minutes: no pause this close to a phase boundary, so every answer is clear-cut
const SPACING = 0.6;  // minutes between pauses, at least
const PHASES: Phase[] = ['drying', 'browning', 'development'];
const NAMES: Record<Phase, string> = { drying: 'Drying', browning: 'Browning', development: 'Development' };
const WHY: Record<Phase, string> = {
  drying: 'still below about 340°F, so the beans are drying out',
  browning: 'past about 340°F and before first crack',
  development: 'after first crack',
};

type Roast = { run: Run; marks: Landmarks; stops: number[] };
type Answer = { minute: number; phase: Phase; picked: Phase };
type Stage = 'ready' | 'playing' | 'asking' | 'answered' | 'done';

const pick = (from: number, to: number) => from + Math.random() * (to - from);

// One pause in each phase, the rest anywhere, never near a boundary or each other.
function chooseStops(m: Landmarks, count: number): number[] {
  const spans: Record<Phase, [number, number]> = {
    drying: [m.turning.minute + 0.5, m.dryEnd.minute - MARGIN],
    browning: [m.dryEnd.minute + MARGIN, m.crack.minute - MARGIN],
    development: [m.crack.minute + MARGIN, m.drop.minute - 0.2],
  };
  for (let attempt = 0; attempt < 200; attempt++) {
    const phases = [...PHASES, ...Array.from({ length: count - 3 }, () => PHASES[Math.floor(Math.random() * 3)])];
    const stops = phases.map((p) => pick(...spans[p])).sort((a, b) => a - b);
    if (stops.every((s, i) => i === 0 || s - stops[i - 1] >= SPACING)) return stops;
  }
  return PHASES.map((p) => (spans[p][0] + spans[p][1]) / 2); // a safe fallback: one mid-phase pause each
}

function roastFor(batch: number, stops: number): Roast {
  const run = simulate({ batch, preheat: preheatFor(batch, 0.75, 9), heat: () => 0.75 }, 2.2);
  const marks = landmarks(run);
  return { run, marks, stops: chooseStops(marks, stops) };
}

export function TryPhases({ drill, onLesson, onHome }: { drill: Drill & { try: PhasesTry }; onLesson: () => void; onHome: () => void }) {
  const t = drill.try;
  const [batch, setBatch] = useState(t.batch.first);
  const [roast, setRoast] = useState<Roast | null>(null);
  const [stage, setStage] = useState<Stage>('ready');
  const [minute, setMinute] = useState(0);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const frameRef = useRef(0);
  const [chartRef, { width, height }] = useChartSize();

  useEffect(() => () => cancelAnimationFrame(frameRef.current), []);

  // Play from `start` to the next pause, or to the drop.
  const play = (r: Roast, start: number, answered: number) => {
    setStage('playing');
    const until = r.stops[answered] ?? r.marks.drop.minute;
    let at = start;
    let last = performance.now();
    const tick = (now: number) => {
      at = Math.min(until, at + Math.min(100, now - last) / MS_PER_MINUTE);
      last = now;
      setMinute(at);
      if (at < until) {
        frameRef.current = requestAnimationFrame(tick);
      } else if (answered < r.stops.length) {
        setStage('asking');
      } else {
        setStage('done');
      }
    };
    frameRef.current = requestAnimationFrame(tick);
  };

  const start = (nextBatch: number) => {
    cancelAnimationFrame(frameRef.current);
    const r = roastFor(nextBatch, t.stops);
    setBatch(nextBatch);
    setRoast(r);
    setAnswers([]);
    setMinute(0);
    play(r, 0, 0);
  };

  const answer = (picked: Phase) => {
    if (!roast) return;
    const next = [...answers, { minute, phase: phaseAt(roast.marks, minute), picked }];
    setAnswers(next);
    setStage('answered');
    if (next.length === roast.stops.length) recordTry(drill.id, next.filter((a) => a.phase !== a.picked).length);
  };

  const points = roast ? roast.run.points.filter((p) => p.minute <= minute) : [];
  const now = points[points.length - 1];
  const color = beanColor(now?.bean ?? 75);
  const { x, y } = roastScale(width, height);
  const right = answers.filter((a) => a.phase === a.picked).length;
  const lastAnswer = answers[answers.length - 1];
  const crackShown = roast && roast.run.crack !== null && minute >= roast.run.crack;

  let title = 'Your turn';
  let body = `A ${batch} g batch roasts on its own and pauses ${t.stops} times. Name the phase at each pause.`;
  if (stage === 'playing') { title = 'Watch the roast'; body = 'Keep an eye on the temperature and the curve.'; }
  if (stage === 'asking') { title = 'Which phase is this?'; body = `${Math.round(now?.temp ?? 0)}°F at ${clock(minute)}.`; }
  if (stage === 'answered' && lastAnswer) {
    title = lastAnswer.picked === lastAnswer.phase ? `Right: ${NAMES[lastAnswer.phase].toLowerCase()}` : `That was ${NAMES[lastAnswer.phase].toLowerCase()}`;
    body = `It’s ${WHY[lastAnswer.phase]}.`;
  }
  if (stage === 'done') {
    title = `${right} of ${answers.length} right`;
    body = right === answers.length
      ? 'You can read a roast. The shading shows the three phases.'
      : 'Filled dots were right. Drying ends near 340°F; development starts at first crack.';
  }

  const phaseBands = roast && stage === 'done' ? [
    { phase: 'drying' as Phase, from: 0, to: roast.marks.dryEnd.minute },
    { phase: 'browning' as Phase, from: roast.marks.dryEnd.minute, to: roast.marks.crack.minute },
    { phase: 'development' as Phase, from: roast.marks.crack.minute, to: roast.marks.drop.minute },
  ] : [];

  return (
    <main className="flex h-dvh min-h-[560px] flex-col overflow-hidden" style={{ backgroundColor: color, color: INK }}>
      <h1 className="sr-only">{drill.title}: your turn</h1>
      <div className="mx-auto flex w-full max-w-xl items-start justify-between px-6 pt-6 tabular-nums">
        <div>
          <div className="text-6xl font-semibold leading-none tracking-tight">{Math.round(now?.temp ?? 75)}°F</div>
          <div className="mt-2 text-lg">bean probe</div>
        </div>
        <div className="max-w-[9rem] text-right text-lg leading-tight"><DrillTitle id={drill.id}>{drill.title}</DrillTitle><br /><span className="opacity-75">{clock(minute)} · {batch} g</span></div>
      </div>

      <div ref={chartRef} className="relative mx-auto min-h-0 w-full max-w-3xl flex-1 overflow-hidden">
        <svg width={width} height={height} className="absolute inset-0" aria-hidden="true">
          {phaseBands.map((b, i) => (
            <g key={b.phase} opacity={i === 1 ? 0.6 : 1}>
              <TargetBand from={b.from} to={b.to} x={x} height={height} label={NAMES[b.phase].toLowerCase()} />
            </g>
          ))}
          <MinuteTicks x={x} height={height} minutes={[3, 6, 9, 12]} />
          {points.length > 1 && <path d={pointsPath(points, x, y)} fill="none" stroke={INK} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />}
          {crackShown && <Mark x={x(roast!.run.crack!)} y={y(CRACK_TEMP)} label="First crack" color={color} />}
          {roast && answers.map((a) => (
            <circle
              key={a.minute}
              cx={x(a.minute)} cy={y(tempAt(roast.run.points, a.minute))} r={7}
              fill={a.phase === a.picked ? INK : color} stroke={INK} strokeWidth={3}
            />
          ))}
          {now && stage !== 'ready' && stage !== 'done' && <Bean x={x(now.minute)} y={y(now.temp)} color={color} />}
        </svg>
      </div>

      <div className="mx-auto mt-4 h-32 w-full max-w-xl shrink-0 px-6" aria-live="polite">
        <h2 className="text-balance text-[1.75rem] font-semibold leading-[1.1] tracking-tight tabular-nums">{title}</h2>
        <p className="mt-3 max-w-[42ch] text-lg leading-snug">{body}</p>
      </div>

      {stage === 'done' && <RateDrill drillId={drill.id} />}
      <nav aria-label="Drill" className="mx-auto flex w-full max-w-xl items-center justify-between gap-2 px-6 pb-6">
        {stage === 'ready' && (
          <>
            <NavButton onClick={onLesson} ground={color}>Lesson</NavButton>
            <NavButton onClick={() => start(batch)} primary ground={color}>Start roast</NavButton>
          </>
        )}
        {stage === 'playing' && <span className="min-h-12" />}
        {stage === 'asking' && PHASES.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => answer(p)}
            className="min-h-12 flex-1 rounded-lg border-[3px] px-1 text-base font-semibold outline-offset-2 focus-visible:outline-3"
            style={{ borderColor: INK }}
          >
            {NAMES[p]}
          </button>
        ))}
        {stage === 'answered' && roast && (
          <>
            <span className="text-lg tabular-nums">{answers.length} of {roast.stops.length}</span>
            <NavButton onClick={() => play(roast, minute, answers.length)} primary ground={color}>
              {answers.length === roast.stops.length ? 'Finish the roast' : 'Keep roasting'}
            </NavButton>
          </>
        )}
        {stage === 'done' && (
          <>
            <NavButton onClick={onHome} ground={color}>Drills</NavButton>
            <NavButton onClick={() => start(t.batch.min + Math.round((Math.random() * (t.batch.max - t.batch.min)) / 25) * 25)} ground={color}>New batch</NavButton>
            <NavButton onClick={() => start(batch)} primary ground={color}>Try again</NavButton>
          </>
        )}
      </nav>
    </main>
  );
}
