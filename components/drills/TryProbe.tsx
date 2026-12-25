'use client';

import { useEffect, useRef, useState } from 'react';
import { Bean, INK, Mark, MinuteTicks, beanColor, clock, pointsPath, roastScale, useChartSize } from './chart';
import { DrillTitle } from './DrillTitle';
import { RateDrill } from './Feedback';
import { NavButton } from './Slider';
import type { Drill, ProbeTry } from '@/lib/drills/catalog';
import { question, ruleAnswer, type Question } from '@/lib/drills/probe';
import { recordTry } from '@/lib/drills/progress';
import { CRACK_TEMP, landmarks, preheatFor, rateOfRise, simulate, type Landmarks, type Run } from '@/lib/drills/sim';

// The roast plays at this pace and pauses a few times; at each, estimate the beans' temperature.
const MS_PER_MINUTE = 1200;
const SPACING = 0.8;  // minutes between pauses, at least
const MIN_ROR = 8;    // °F/min: pause only while the gap is big enough to tell the answers apart

type Roast = { run: Run; marks: Landmarks; stops: number[] };
type Answer = Question & { picked: number };
type Stage = 'ready' | 'playing' | 'asking' | 'answered' | 'done';

const pick = (from: number, to: number) => from + Math.random() * (to - from);

function chooseStops(run: Run, m: Landmarks, count: number): number[] {
  const from = m.rorPeak.minute + 0.4;
  let to = from;
  for (const p of run.points) if (p.minute > from && p.minute <= m.crack.minute && rateOfRise(run.points, p.minute) >= MIN_ROR) to = p.minute;
  for (let attempt = 0; attempt < 500; attempt++) {
    const stops = Array.from({ length: count }, () => pick(from, to)).sort((a, b) => a - b);
    if (stops.every((s, i) => i === 0 || s - stops[i - 1] >= SPACING)) return stops;
  }
  return Array.from({ length: count }, (_, i) => from + ((i + 0.5) / count) * (to - from)); // evenly spread
}

function roastFor(batch: number, t: ProbeTry): Roast {
  const run = simulate({ batch, preheat: preheatFor(batch, t.heat, 9), heat: () => t.heat }, 2.2);
  const marks = landmarks(run);
  return { run, marks, stops: chooseStops(run, marks, t.stops) };
}

export function TryProbe({ drill, onLesson, onHome }: { drill: Drill & { try: ProbeTry }; onLesson: () => void; onHome: () => void }) {
  const t = drill.try;
  const [batch, setBatch] = useState(t.batch.first);
  const [roast, setRoast] = useState<Roast | null>(null);
  const [stage, setStage] = useState<Stage>('ready');
  const [minute, setMinute] = useState(0);
  const [asked, setAsked] = useState<Question | null>(null);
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
        setAsked(question(r.run, at));
        setStage('asking');
      } else {
        setStage('done');
      }
    };
    frameRef.current = requestAnimationFrame(tick);
  };

  const start = (nextBatch: number) => {
    cancelAnimationFrame(frameRef.current);
    const r = roastFor(nextBatch, t);
    setBatch(nextBatch);
    setRoast(r);
    setAnswers([]);
    setMinute(0);
    play(r, 0, 0);
  };

  const answer = (picked: number) => {
    if (!roast || !asked) return;
    const next = [...answers, { ...asked, picked }];
    setAnswers(next);
    setStage('answered');
    if (next.length === roast.stops.length) recordTry(drill.id, next.filter((a) => a.picked !== a.right).length);
  };

  const points = roast ? roast.run.points.filter((p) => p.minute <= minute) : [];
  const now = points[points.length - 1];
  const color = beanColor(now?.bean ?? 75);
  const { x, y } = roastScale(width, height);
  const climbing = roast && now && now.minute > roast.run.turning.minute + 0.25;
  const rorNow = climbing ? rateOfRise(points, now.minute) : null;
  const correct = answers.filter((a) => a.picked === a.right).length;
  const lastAnswer = answers[answers.length - 1];
  const crackShown = roast && roast.run.crack !== null && minute >= roast.run.crack;
  const beans = roast && stage === 'done' ? roast.run.points.map((p) => ({ minute: p.minute, temp: p.bean })) : [];

  let title = 'Your turn';
  let body = `A ${batch} g batch roasts on its own and pauses ${t.stops} times. Each time, say how hot the beans really are.`;
  if (stage === 'playing') { title = 'Watch the roast'; body = 'Keep an eye on the probe and the rate of rise.'; }
  if (stage === 'asking' && asked) { title = 'How hot are the beans?'; body = `The probe reads ${asked.probe}°F, rising ${asked.ror}°F a minute.`; }
  if (stage === 'answered' && lastAnswer) {
    const a = lastAnswer;
    const rule = `${a.probe} + ${a.ror} ÷ 2 ≈ ${ruleAnswer(a)}°F`;
    const k = a.multiples[a.picked];
    if (a.picked === a.right) { title = `Right: about ${a.options[a.right]}°F`; body = `${rule}. The beans were at ${a.bean}°F.`; }
    else if (k === 0) { title = 'That’s the probe'; body = `The beans run ahead of it: ${rule}. They were at ${a.bean}°F.`; }
    else if (k < 0) { title = 'Other way'; body = `The probe lags, so the beans are hotter: ${rule}. They were at ${a.bean}°F.`; }
    else { title = 'Too far ahead'; body = `The probe is only about half a minute behind: ${rule}. The beans were at ${a.bean}°F.`; }
  }
  if (stage === 'done') {
    title = `${correct} of ${answers.length} right`;
    body = correct === answers.length
      ? 'You can read through the lag. The dashed line is where the beans really were.'
      : 'The dashed line is the beans. Add half the rate of rise to the probe.';
  }

  return (
    <main className="flex h-dvh min-h-[560px] flex-col overflow-hidden" style={{ backgroundColor: color, color: INK }}>
      <h1 className="sr-only">{drill.title}: your turn</h1>
      <div className="mx-auto flex w-full max-w-xl items-start justify-between px-6 pt-6 tabular-nums">
        <div>
          <div className="text-6xl font-semibold leading-none tracking-tight">{Math.round(now?.temp ?? 75)}°F</div>
          <div className="mt-2 text-lg">bean probe{rorNow !== null && <>, rising <span className="font-semibold">{Math.max(0, Math.round(rorNow))}°F/min</span></>}</div>
        </div>
        <div className="max-w-[9rem] text-right text-lg leading-tight"><DrillTitle id={drill.id}>{drill.title}</DrillTitle><br /><span className="opacity-75">{clock(minute)} · {batch} g</span></div>
      </div>

      <div ref={chartRef} className="relative mx-auto min-h-0 w-full max-w-3xl flex-1 overflow-hidden">
        <svg width={width} height={height} className="absolute inset-0" aria-hidden="true">
          <MinuteTicks x={x} height={height} minutes={[3, 6, 9, 12]} />
          {beans.length > 1 && <path d={pointsPath(beans, x, y)} fill="none" stroke={INK} strokeWidth={3} strokeDasharray="10 7" strokeLinecap="round" />}
          {points.length > 1 && <path d={pointsPath(points, x, y)} fill="none" stroke={INK} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />}
          {crackShown && <Mark x={x(roast!.run.crack!)} y={y(CRACK_TEMP)} label="First crack" color={color} />}
          {answers.map((a) => (
            <g key={a.minute}>
              <line x1={x(a.minute)} x2={x(a.minute)} y1={y(a.probe)} y2={y(a.bean)} stroke={INK} strokeOpacity={0.4} strokeWidth={2} />
              <circle cx={x(a.minute)} cy={y(a.bean)} r={7} fill={a.picked === a.right ? INK : color} stroke={INK} strokeWidth={3} />
            </g>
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
        {stage === 'asking' && asked?.options.map((o, i) => (
          <button
            key={i}
            type="button"
            onClick={() => answer(i)}
            className="min-h-12 flex-1 rounded-lg border-[3px] px-1 text-base font-semibold tabular-nums outline-offset-2 focus-visible:outline-3"
            style={{ borderColor: INK }}
          >
            {o}°F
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
