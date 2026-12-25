'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bean, INK, Mark, MinuteTicks, RorCurve, TargetBand, beanColor, clock, pointsPath, roastScale, rorScale, useChartSize } from './chart';
import { DrillTitle } from './DrillTitle';
import { RateDrill } from './Feedback';
import { NavButton, Slider } from './Slider';
import { lockedDrumFor, type CrackWindowTry, type Drill } from '@/lib/drills/catalog';
import { recordTry } from '@/lib/drills/progress';
import { CRACK_TEMP, advance, charge, isCrack, paceVersus, preheatFor, rateOfRise, rorCurve, simulate, type RoastPoint } from '@/lib/drills/sim';

const MS_PER_ROAST_MINUTE = 4000;
const LAST_MINUTE = 13;
const PACE_STEP = 5 / 60; // the live readout moves in 5-second steps, so it counts calmly

export const seconds = (minutes: number) => {
  const s = Math.round(Math.abs(minutes) * 60);
  return s < 60 ? `${s} s` : clock(Math.abs(minutes));
};

function paceText(pace: number | null) {
  if (pace === null) return 'beans just went in';
  const rounded = Math.round(pace / PACE_STEP) * PACE_STEP;
  if (rounded === 0) return 'on pace';
  return rounded < 0 ? `${seconds(rounded)} behind` : `${seconds(rounded)} ahead`;
}

function verdict(crack: number | null, t: CrackWindowTry, rorAtCrack: number | null) {
  if (crack === null) return { title: 'It never reached first crack', body: 'The beans ran out of heat. Start the drum hotter, or turn the heat up early.' };
  if (t.lockedDrum && crack < t.target.from) return { title: 'Too fast', body: `First crack at ${clock(crack)}, ${seconds(t.target.from - crack)} early. The heat stayed high too long: ease it back before the curve catches up.` };
  if (t.lockedDrum && crack > t.target.to) return { title: 'Too slow', body: `First crack at ${clock(crack)}, ${seconds(crack - t.target.to)} late. Turn the heat up sooner: it takes a couple of minutes to show.` };
  if (crack < t.target.from) return { title: 'Too fast', body: `First crack at ${clock(crack)}, ${seconds(t.target.from - crack)} before the target. Try a cooler drum or a little less heat.` };
  if (crack > t.target.to) return { title: 'Too slow', body: `First crack at ${clock(crack)}, ${seconds(crack - t.target.to)} after the target. Start hotter, or add heat sooner.` };
  if (t.rorTarget !== undefined && rorAtCrack !== null) {
    if (rorAtCrack < t.rorTarget) return { title: 'Running out of steam', body: `First crack on time at ${clock(crack)}, but the rate was down to ${rorAtCrack.toFixed(1)}°F a minute. Keep more heat on, and if crack then comes early, start the drum a little cooler.` };
    return { title: 'On time, with momentum', body: `First crack at ${clock(crack)}, still rising ${rorAtCrack.toFixed(1)}°F a minute.` };
  }
  return { title: 'Right on time', body: `First crack at ${clock(crack)}, inside the target.` };
}

// Seconds outside the target, for progress: 0 when on target. A rate of rise short of its
// target counts too, at 15 "seconds" per °F/min, so a near miss reads as close.
const offBy = (crack: number | null, t: CrackWindowTry, rorAtCrack: number | null) => {
  if (crack === null) return Infinity;
  const late = Math.max(0, t.target.from - crack, crack - t.target.to) * 60;
  const slow = t.rorTarget !== undefined && rorAtCrack !== null ? Math.max(0, t.rorTarget - rorAtCrack) * 15 : 0;
  return late + slow;
};

type Phase = 'ready' | 'running' | 'done';

export function TryCrackWindow({ drill, onLesson, onHome }: { drill: Drill & { try: CrackWindowTry }; onLesson: () => void; onHome: () => void }) {
  const t = drill.try;
  const [batch, setBatch] = useState(t.batch.first);
  const [chosenPreheat, setPreheat] = useState(390);
  const preheat = t.lockedDrum ? lockedDrumFor(batch, t.lockedDrum) : chosenPreheat;
  const [heat, setHeat] = useState(75);
  const [phase, setPhase] = useState<Phase>('ready');
  const [points, setPoints] = useState<RoastPoint[]>([]);
  const [crack, setCrack] = useState<number | null>(null);
  const [previous, setPrevious] = useState<RoastPoint[] | null>(null);
  const [rorAtCrack, setRorAtCrack] = useState<number | null>(null);
  const heatRef = useRef(heat);
  const frameRef = useRef(0);
  const [chartRef, { width, height }] = useChartSize();

  // The path that cracks mid-target at steady heat. It runs on past crack so late roasts
  // still have something to compare with; it's drawn only up to crack.
  const onPace = useMemo(() => {
    const middle = (t.target.from + t.target.to) / 2;
    const ref = t.referenceHeat ?? 0.75;
    const path = simulate({ batch, preheat: preheatFor(batch, ref, middle), heat: () => ref }, 3);
    return { all: path.points, drawn: path.points.filter((p) => p.minute <= (path.crack ?? Infinity)) };
  }, [batch, t.target, t.referenceHeat]);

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
    setRorAtCrack(null);
    let crackRor: number | null = null;
    const tick = (now: number) => {
      const dtMinutes = Math.min(100, now - last) / MS_PER_ROAST_MINUTE;
      last = now;
      s = advance(s, heatRef.current / 100, dtMinutes * 60);
      minute += dtMinutes;
      trail.push({ minute, temp: s.probe, bean: s.bean });
      if (crackAt === null && isCrack(trail, s.probe)) {
        crackAt = minute;
        crackRor = rateOfRise(trail, minute);
        setCrack(minute);
        setRorAtCrack(crackRor);
      }
      setPoints([...trail]);
      if ((crackAt !== null && minute >= crackAt + 0.25) || minute >= LAST_MINUTE) {
        recordTry(drill.id, offBy(crackAt, t, crackRor));
        setPhase('done');
      } else {
        frameRef.current = requestAnimationFrame(tick);
      }
    };
    frameRef.current = requestAnimationFrame(tick);
  }, [batch, preheat, drill.id, t]);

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
  const color = beanColor(now?.bean ?? 75);
  const { x, y } = roastScale(width, height);
  const pace = now && phase === 'running' && crack === null ? paceVersus(onPace.all, now.minute, now.temp) : null;

  let title = 'Your turn';
  let body = t.intro.replace('{batch}', String(batch));
  if (phase === 'running') {
    title = crack !== null ? 'First crack' : paceText(pace).replace(/^./, (c) => c.toUpperCase());
    body = 'Stay close to the dotted line. Change the heat if you drift.';
  }
  if (phase === 'done') ({ title, body } = verdict(crack, t, rorAtCrack));

  // The rate of rise, live, once the reading has turned and started climbing.
  const showRor = t.rorTarget !== undefined;
  const turning = points.length ? points.reduce((low, p) => (p.temp < low.temp ? p : low), points[0]) : null;
  const climbing = showRor && now && turning && now.minute > turning.minute + 0.25;
  const rorNow = climbing ? rateOfRise(points, now.minute) : null;
  const rorLine = climbing ? rorCurve(points, turning.minute, now.minute) : [];
  const ror = rorScale(height);

  return (
    <main className="flex h-dvh min-h-[560px] flex-col overflow-hidden" style={{ backgroundColor: color, color: INK }}>
      <h1 className="sr-only">{drill.title}: your turn</h1>
      <div className="mx-auto flex w-full max-w-xl items-start justify-between px-6 pt-6 tabular-nums">
        <div>
          <div className="text-6xl font-semibold leading-none tracking-tight">{Math.round(now?.temp ?? preheat)}°F</div>
          <div className="mt-2 text-lg">
            {phase === 'ready' ? 'drum, before the beans go in' : 'bean probe'}
            {rorNow !== null && <>, rising <span className="font-semibold">{Math.max(0, rorNow).toFixed(0)}°F/min</span></>}
          </div>
        </div>
        <div className="max-w-[9rem] text-right text-lg leading-tight"><DrillTitle id={drill.id}>{drill.title}</DrillTitle><br /><span className="opacity-75">{clock(now?.minute ?? 0)} · {batch} g</span></div>
      </div>

      <div ref={chartRef} className="relative mx-auto min-h-0 w-full max-w-3xl flex-1 overflow-hidden">
        <svg width={width} height={height} className="absolute inset-0" aria-hidden="true">
          <TargetBand from={t.target.from} to={t.target.to} x={x} height={height} />
          <MinuteTicks x={x} height={height} minutes={[3, 6, 9, 12]} />
          <path d={pointsPath(onPace.drawn, x, y)} fill="none" stroke={INK} strokeWidth={2.5} strokeDasharray="2 8" strokeLinecap="round" />
          {previous && <path d={pointsPath(previous, x, y)} fill="none" stroke={INK} strokeOpacity={0.3} strokeWidth={5} strokeLinecap="round" />}
          {showRor && (
            <g>
              <line x1={x(t.target.from) - 40} x2={x(t.target.to) + 40} y1={ror(t.rorTarget!)} y2={ror(t.rorTarget!)} stroke={INK} strokeWidth={2} strokeOpacity={0.5} />
              <text x={x(t.target.to) + 44} y={ror(t.rorTarget!) + 5} fontSize={13} fill={INK}>{t.rorTarget}°F/min</text>
            </g>
          )}
          {showRor && <RorCurve points={rorLine} x={x} height={height} />}
          {points.length > 1 && <path d={pointsPath(points, x, y)} fill="none" stroke={INK} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />}
          {crack !== null && <Mark x={x(crack)} y={y(CRACK_TEMP)} label="First crack" color={color} above />}
          {now && phase === 'running' && <Bean x={x(now.minute)} y={y(now.temp)} color={color} />}
        </svg>
      </div>

      <div className="mx-auto grid w-full max-w-xl gap-1 px-6 text-lg">
        <Slider label="Drum at start" value={preheat} min={350} max={450} step={5} unit="°F" locked={phase !== 'ready' || t.lockedDrum ? 'Locked' : undefined} onChange={setPreheat} ground={color} />
        <Slider label="Heat" value={heat} min={0} max={100} unit="%" locked={phase === 'done' ? 'Locked' : undefined} onChange={changeHeat} ground={color} />
      </div>

      <div className="mx-auto mt-4 h-32 w-full max-w-xl shrink-0 px-6" aria-live="polite">
        <h2 className="text-balance text-[1.75rem] font-semibold leading-[1.1] tracking-tight">{title}</h2>
        <p className="mt-3 max-w-[42ch] text-lg leading-snug">{body}</p>
      </div>

      {phase === 'done' && <RateDrill drillId={drill.id} />}
      <nav aria-label="Drill" className="mx-auto flex w-full max-w-xl items-center justify-between gap-2 px-6 pb-6">
        {phase === 'ready' && (
          <>
            <NavButton onClick={onLesson} ground={color}>Lesson</NavButton>
            <NavButton onClick={run} primary ground={color}>Start roast</NavButton>
          </>
        )}
        {phase === 'running' && <span className="min-h-12" />}
        {phase === 'done' && (
          <>
            <NavButton onClick={onHome} ground={color}>Drills</NavButton>
            <NavButton onClick={() => reset(t.batch.min + Math.round((Math.random() * (t.batch.max - t.batch.min)) / 5) * 5, false)} ground={color}>New batch</NavButton>
            <NavButton onClick={() => reset(batch, true)} primary ground={color}>Try again</NavButton>
          </>
        )}
      </nav>
    </main>
  );
}
