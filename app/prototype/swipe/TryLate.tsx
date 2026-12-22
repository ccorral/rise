'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bean, INK, Mark, MinuteTicks, TargetBand, beanColor, clock, pointsPath, roastScale, useChartSize,
} from './chart';
import {
  CRACK_TEMP, TARGET, advance, charge, isCrack, paceVersus, preheatFor, simulate,
  type RoastPoint,
} from './sim';

const MS_PER_ROAST_MINUTE = 4000;
const LAST_MINUTE = 13;
const FIRST_BATCH = 700;

const seconds = (minutes: number) => {
  const s = Math.round(Math.abs(minutes) * 60);
  return s < 60 ? `${s} s` : clock(Math.abs(minutes));
};

// The live readout moves in 5-second steps, so it counts calmly rather than ticking every frame.
const PACE_STEP = 5 / 60;
function paceText(pace: number | null) {
  if (pace === null) return 'beans just went in';
  const rounded = Math.round(pace / PACE_STEP) * PACE_STEP;
  if (rounded === 0) return 'on pace';
  return rounded < 0 ? `${seconds(rounded)} behind` : `${seconds(rounded)} ahead`;
}

function verdict(crack: number | null) {
  if (crack === null) return { title: 'It never reached first crack', body: 'The beans ran out of heat. Start the drum hotter, or turn the heat up early.' };
  if (crack < TARGET.from) return { title: 'Too fast', body: `First crack at ${clock(crack)}, ${seconds(TARGET.from - crack)} before the target. Try a cooler drum or a little less heat.` };
  if (crack > TARGET.to) return { title: 'Still running late', body: `First crack at ${clock(crack)}, ${seconds(crack - TARGET.to)} after the target. Start hotter, or add heat sooner.` };
  return { title: 'Right on time', body: `First crack at ${clock(crack)}, inside the target. That big batch didn’t slow you down.` };
}

type Phase = 'ready' | 'running' | 'done';

export function TryLate({ onLesson }: { onLesson: () => void }) {
  const [batch, setBatch] = useState(FIRST_BATCH);
  const [preheat, setPreheat] = useState(390);
  const [heat, setHeat] = useState(75);
  const [phase, setPhase] = useState<Phase>('ready');
  const [points, setPoints] = useState<RoastPoint[]>([]);
  const [crack, setCrack] = useState<number | null>(null);
  const [previous, setPrevious] = useState<RoastPoint[] | null>(null);
  const heatRef = useRef(heat);
  const frameRef = useRef(0);
  const [chartRef, { width, height }] = useChartSize();

  // The path that would crack in the middle of the target with steady heat. It runs on
  // past crack so late roasts still have something to compare with; it's drawn to crack.
  const onPace = useMemo(() => {
    const middle = (TARGET.from + TARGET.to) / 2;
    const path = simulate({ batch, preheat: preheatFor(batch, 0.75, middle), heat: () => 0.75 }, 3);
    return { all: path.points, drawn: path.points.filter((p) => p.minute <= (path.crack ?? Infinity)) };
  }, [batch]);

  useEffect(() => () => cancelAnimationFrame(frameRef.current), []);

  const run = useCallback(() => {
    setPhase('running');
    let s = charge(batch, preheat);
    let minute = 0;
    const trail: RoastPoint[] = [{ minute: 0, temp: s.probe, bean: s.bean }];
    let crackAt: number | null = null;
    let last = performance.now();
    setPoints(trail);
    setCrack(null);
    const tick = (now: number) => {
      const dtMinutes = Math.min(100, now - last) / MS_PER_ROAST_MINUTE;
      last = now;
      s = advance(s, heatRef.current / 100, dtMinutes * 60);
      minute += dtMinutes;
      trail.push({ minute, temp: s.probe, bean: s.bean });
      if (crackAt === null && isCrack(trail, s.probe)) {
        crackAt = minute;
        setCrack(minute);
      }
      setPoints([...trail]);
      const finished = (crackAt !== null && minute >= crackAt + 0.25) || minute >= LAST_MINUTE;
      if (finished) setPhase('done');
      else frameRef.current = requestAnimationFrame(tick);
    };
    frameRef.current = requestAnimationFrame(tick);
  }, [batch, preheat]);

  const reset = (nextBatch: number, keepPrevious: boolean) => {
    cancelAnimationFrame(frameRef.current);
    setPrevious(keepPrevious ? points : null);
    setBatch(nextBatch);
    setPoints([]);
    setCrack(null);
    setPhase('ready');
  };

  const changeHeat = (value: number) => {
    setHeat(value);
    heatRef.current = value;
  };

  const now = points[points.length - 1];
  const temp = now?.temp ?? preheat;
  const color = beanColor(now?.bean ?? 75);
  const { x, y } = roastScale(width, height);
  const pace = now && phase === 'running' && crack === null ? paceVersus(onPace.all, now.minute, now.temp) : null;

  let title = 'Your turn';
  let body = `This batch is ${batch} g. Set the drum and the heat so first crack lands between ${clock(TARGET.from)} and ${clock(TARGET.to)}.`;
  if (phase === 'running') {
    title = crack !== null ? 'First crack' : paceText(pace).replace(/^./, (c) => c.toUpperCase());
    body = 'Stay close to the dotted line. Turn the heat up if you’re falling behind.';
  }
  if (phase === 'done') ({ title, body } = verdict(crack));

  return (
    <main className="flex h-dvh min-h-[560px] flex-col overflow-hidden" style={{ backgroundColor: color, color: INK }}>
      <h1 className="sr-only">Roast a big batch on time</h1>
      <div className="mx-auto flex w-full max-w-xl items-start justify-between px-6 pt-6 tabular-nums">
        <div>
          <div className="text-6xl font-semibold leading-none tracking-tight">{Math.round(temp)}°F</div>
          <div className="mt-2 text-lg">{phase === 'ready' ? 'drum, before the beans go in' : 'bean probe'}</div>
        </div>
        <div className="text-right text-lg leading-tight">{clock(now?.minute ?? 0)}<br />{batch} g</div>
      </div>

      <div ref={chartRef} className="relative mx-auto min-h-0 w-full max-w-3xl flex-1 overflow-hidden">
        <svg width={width} height={height} className="absolute inset-0" aria-hidden="true">
          <TargetBand from={TARGET.from} to={TARGET.to} x={x} height={height} />
          <MinuteTicks x={x} height={height} minutes={[3, 6, 9, 12]} />
          <path d={pointsPath(onPace.drawn, x, y)} fill="none" stroke={INK} strokeWidth={2.5} strokeDasharray="2 8" strokeLinecap="round" />
          {previous && <path d={pointsPath(previous, x, y)} fill="none" stroke={INK} strokeOpacity={0.3} strokeWidth={5} strokeLinecap="round" />}
          {points.length > 1 && <path d={pointsPath(points, x, y)} fill="none" stroke={INK} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />}
          {crack !== null && <Mark x={x(crack)} y={y(CRACK_TEMP)} label="First crack" color={color} above />}
          {now && phase === 'running' && <Bean x={x(now.minute)} y={y(now.temp)} color={color} />}
        </svg>
      </div>

      <div className="mx-auto grid w-full max-w-xl gap-1 px-6 text-lg">
        <label className="flex items-center gap-4">
          <span className="w-28 font-semibold leading-tight">Drum at start</span>
          <input
            type="range" min={350} max={450} step={5} value={preheat}
            disabled={phase !== 'ready'}
            onChange={(e) => setPreheat(Number(e.target.value))}
            aria-valuetext={`${preheat}°F`}
            style={{ '--fill': `${preheat - 350}%`, '--ink': INK, '--bg': color } as React.CSSProperties}
            className="drill-control h-12 flex-1 cursor-pointer disabled:cursor-default"
          />
          <span className="w-14 text-right tabular-nums">{preheat}°F</span>
        </label>
        <label className="flex items-center gap-4">
          <span className="w-28 font-semibold">Heat</span>
          <input
            type="range" min={0} max={100} step={1} value={heat}
            disabled={phase === 'done'}
            onChange={(e) => changeHeat(Number(e.target.value))}
            aria-valuetext={`${heat}%`}
            style={{ '--fill': `${heat}%`, '--ink': INK, '--bg': color } as React.CSSProperties}
            className="drill-control h-12 flex-1 cursor-pointer disabled:cursor-default"
          />
          <span className="w-14 text-right tabular-nums">{heat}%</span>
        </label>
      </div>

      <div className="mx-auto mt-4 h-32 w-full max-w-xl shrink-0 px-6" aria-live="polite">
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
        {phase === 'done' && (
          <>
            <button type="button" onClick={() => reset(600 + Math.round(Math.random() * 40) * 5, false)} className="min-h-12 rounded-lg text-lg font-semibold outline-offset-2 focus-visible:outline-3">New batch</button>
            <button type="button" onClick={() => reset(batch, true)} className="min-h-12 rounded-lg px-5 text-lg font-semibold outline-offset-2 focus-visible:outline-3" style={{ backgroundColor: INK, color }}>Try again</button>
          </>
        )}
      </nav>
    </main>
  );
}
