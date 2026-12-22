'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { beanColor } from './story';
import {
  BEAN_X, Bean, INK, Mark, clock, pointsPath, stepWidthFor, tempScale, useChartSize,
  type Point,
} from './chart';
import {
  END_MINUTE, idealRun, leadIn, reactionMinute, start, step, timeLost,
  type Conditions, type Sample,
} from './trial';

const MS_PER_ROAST_MINUTE = 8000;
const NUDGE_AFTER = 0.9; // roast minutes of an ignored stall before a hint appears
const FIRST_STALL: Conditions = { startMinute: 5.33, startAir: 85 };

type Phase = 'ready' | 'running' | 'done';

const duration = (minutes: number) => {
  const s = Math.round(minutes * 60);
  return s < 60 ? `${s} seconds` : `${clock(minutes)} minutes`;
};

function verdict(reacted: number | null, lost: number, startMinute: number) {
  if (reacted === null) return { title: 'The roast never recovered', body: 'The air stayed high, so the beans kept losing heat. Watch what happens when you turn it down.' };
  const when = `You turned the air down ${duration(reacted - startMinute)} in`;
  if (lost <= 1 / 3) return { title: 'Great save', body: `${when}. The roast barely lost any time.` };
  if (lost <= 5 / 6) return { title: 'You saved it', body: `${when}. The stall cost about ${duration(lost)}. Try reacting sooner.` };
  return { title: 'The stall dragged on', body: `${when}. It cost ${duration(lost)}. Turn the air down as soon as the line starts to flatten.` };
}

export function TryStall({ onLesson }: { onLesson: () => void }) {
  const [conditions, setConditions] = useState(FIRST_STALL);
  const [phase, setPhase] = useState<Phase>('ready');
  const [samples, setSamples] = useState<Sample[]>(() => [start(FIRST_STALL)]);
  const [previous, setPrevious] = useState<Point[] | null>(null);
  const [air, setAir] = useState(FIRST_STALL.startAir);
  const airRef = useRef(air);
  const frameRef = useRef(0);
  const [chartRef, { width, height }] = useChartSize();

  const ideal = useMemo(() => idealRun(conditions), [conditions]);
  const before = useMemo(() => leadIn(conditions), [conditions]);
  const now = samples[samples.length - 1];
  const color = beanColor(now.temp);

  const reset = useCallback((c: Conditions, keepPrevious: boolean) => {
    cancelAnimationFrame(frameRef.current);
    setPrevious(keepPrevious ? samples : null);
    setConditions(c);
    setSamples([start(c)]);
    setAir(c.startAir);
    airRef.current = c.startAir;
    setPhase('ready');
  }, [samples]);

  const run = useCallback(() => {
    setPhase('running');
    let last = performance.now();
    let s = samples[0];
    const tick = (t: number) => {
      const dt = Math.min(100, t - last) / MS_PER_ROAST_MINUTE;
      last = t;
      s = step(s, airRef.current, dt);
      const finished = s.minute >= END_MINUTE;
      const sampleNow = s;
      setSamples((prev) => [...prev, sampleNow]);
      if (finished) setPhase('done');
      else frameRef.current = requestAnimationFrame(tick);
    };
    frameRef.current = requestAnimationFrame(tick);
  }, [samples]);

  useEffect(() => () => cancelAnimationFrame(frameRef.current), []);

  const changeAir = (value: number) => {
    setAir(value);
    airRef.current = value;
  };

  // While running the paper scrolls past the bean; when done, zoom out to the whole attempt.
  const done = phase === 'done';
  const span = END_MINUTE - conditions.startMinute;
  const fitWidth = (width - 64) / span;
  const stepWidth = done ? fitWidth : stepWidthFor(width);
  const x = done
    ? (m: number) => 32 + (m - conditions.startMinute) * fitWidth
    : (m: number) => width * BEAN_X + (m - now.minute) * stepWidth;
  const y = tempScale(height, 300, 390);

  const reacted = reactionMinute(samples);
  const lost = timeLost(ideal, now.temp);
  const result = verdict(reacted, lost, conditions.startMinute);
  const idealSoFar = done ? ideal : ideal.filter((p) => p.minute <= now.minute);
  const gap = (idealSoFar[idealSoFar.length - 1]?.temp ?? now.temp) - now.temp;
  const ignoredStall = phase === 'running' && air > 50 && now.rate < 5 && now.minute - conditions.startMinute > NUDGE_AFTER;

  let title = 'Your turn';
  let body = 'Another stall is starting. Keep the roast climbing.';
  if (phase === 'running') { title = 'Keep it climbing'; body = ignoredStall ? 'The line has gone flat. What did the lesson change?' : 'The roast is running. Use the air control when you need it.'; }
  if (done) ({ title, body } = result);

  return (
    <main className="flex h-dvh min-h-[560px] flex-col overflow-hidden" style={{ backgroundColor: color, color: INK }}>
      <h1 className="sr-only">Fix a stalled roast yourself</h1>
      <div className="mx-auto flex w-full max-w-xl items-start justify-between px-6 pt-6 tabular-nums">
        <div>
          <div className="text-6xl font-semibold leading-none tracking-tight">{Math.round(now.temp)}°F</div>
          <div className="mt-2 text-lg">{now.rate < 0 ? `falling ${Math.abs(Math.round(now.rate))}° a minute` : `rising ${Math.round(now.rate)}° a minute`}</div>
        </div>
        <div className="text-right text-lg leading-tight">{clock(now.minute)}<br />into the roast</div>
      </div>

      <div ref={chartRef} className="relative min-h-0 flex-1 overflow-hidden">
        <svg width={width} height={height} className="absolute inset-0" aria-hidden="true">
          {previous && (
            <path d={pointsPath(previous, x, y)} fill="none" stroke={INK} strokeOpacity={0.3} strokeWidth={5} strokeLinecap="round" />
          )}
          {gap > 0.5 && (
            <path d={pointsPath(idealSoFar, x, y)} fill="none" stroke={INK} strokeWidth={2.5} strokeDasharray="2 8" strokeLinecap="round" />
          )}
          {done && (
            <text x={x(END_MINUTE)} y={y(ideal[ideal.length - 1].temp) - 14} textAnchor="end" fontSize={15} fill={INK}>where it should be</text>
          )}
          {done && previous && (
            <text x={x(END_MINUTE)} y={y(previous[previous.length - 1].temp) + 26} textAnchor="end" fontSize={15} fill={INK} opacity={0.6}>last try</text>
          )}
          <path d={pointsPath(done ? samples : [...before, ...samples], x, y)} fill="none" stroke={INK} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" />
          {done && reacted !== null && (
            <Mark x={x(reacted)} y={y(samples.find((s) => s.minute === reacted)!.temp)} label="Air down" color={color} />
          )}
          <Bean x={x(now.minute)} y={y(now.temp)} color={color} />
        </svg>
      </div>

      <label className="mx-auto flex w-full max-w-xl items-center gap-4 px-6 text-lg">
        <span className="font-semibold">Air</span>
        <input
          type="range" min={0} max={100} step={1} value={air}
          disabled={phase !== 'running'}
          onChange={(e) => changeAir(Number(e.target.value))}
          aria-valuetext={`${air}%`}
          style={{ '--fill': `${air}%`, '--ink': INK, '--bg': color } as React.CSSProperties}
          className="air-control h-12 flex-1 cursor-pointer disabled:cursor-default"
        />
        <span className="w-11 text-right tabular-nums">{air}%</span>
      </label>

      <div className="mx-auto mt-6 h-40 w-full max-w-xl shrink-0 px-6" aria-live="polite">
        <h2 className="text-balance text-[1.75rem] font-semibold leading-[1.1] tracking-tight">{title}</h2>
        <p className="mt-3 max-w-[42ch] text-lg leading-snug">{body}</p>
      </div>

      <nav aria-label="Drill" className="mx-auto flex w-full max-w-xl items-center justify-between gap-2 px-6 pb-6">
        {phase === 'ready' && (
          <>
            <button type="button" onClick={onLesson} className="min-h-12 rounded-lg text-lg font-semibold outline-offset-2 focus-visible:outline-3">Lesson</button>
            <button type="button" onClick={run} className="min-h-12 rounded-lg px-5 text-lg font-semibold outline-offset-2 focus-visible:outline-3" style={{ backgroundColor: INK, color }}>Start roast</button>
          </>
        )}
        {phase === 'running' && <span className="min-h-12" />}
        {done && (
          <>
            <button
              type="button"
              onClick={() => reset({ startMinute: 5.2 + Math.random() * 0.4, startAir: 72 + Math.round(Math.random() * 20) }, false)}
              className="min-h-12 rounded-lg text-lg font-semibold outline-offset-2 focus-visible:outline-3"
            >
              New stall
            </button>
            <button type="button" onClick={() => reset(conditions, true)} className="min-h-12 rounded-lg px-5 text-lg font-semibold outline-offset-2 focus-visible:outline-3" style={{ backgroundColor: INK, color }}>Try again</button>
          </>
        )}
      </nav>
    </main>
  );
}
