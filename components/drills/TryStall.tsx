'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bean, INK, Mark, MinuteTicks, RorCurve, beanColor, clock, pointsPath, roastScale, rorScale, useChartSize } from './chart';
import { DrillTitle } from './DrillTitle';
import { RateDrill } from './Feedback';
import { NavButton, Slider } from './Slider';
import { seconds } from './TryCrackWindow';
import type { Drill, StallTry } from '@/lib/drills/catalog';
import { recordTry } from '@/lib/drills/progress';
import { CRACK_TEMP, advance, charge, isCrack, preheatFor, rateOfRise, rorCurve, simulate, type RoastPoint } from '@/lib/drills/sim';

// Nothing to decide until the heat is cut, so the roast fast-forwards to it, then slows down
// so there's time to react.
const MS_PER_MINUTE_BEFORE = 1500;
const MS_PER_MINUTE_AFTER = 5000;

type Phase = 'ready' | 'running' | 'done';
type Result = { low: number; zeroAt: number | null; raisedAt: number | null; crack: number };

// The lowest rate of rise from first crack to the end of the trail, and when it first hit zero.
function lowest(points: RoastPoint[], crack: number) {
  const end = points[points.length - 1].minute;
  let low = Infinity, zeroAt: number | null = null;
  for (let m = crack; m <= end; m += 1 / 60) {
    const r = rateOfRise(points, m);
    low = Math.min(low, r);
    if (zeroAt === null && r <= 0) zeroAt = m;
  }
  return { low, zeroAt };
}

function verdict(r: Result, t: StallTry) {
  const cut = `${Math.round(t.cutTo * 100)}%`;
  const when = r.raisedAt === null ? null
    : r.raisedAt < r.crack ? `${seconds(r.crack - r.raisedAt)} before first crack`
    : `${seconds(r.raisedAt - r.crack)} after first crack`;
  if (r.low >= t.floor) return { title: 'Kept it moving', body: `You turned the heat up ${when}. After first crack the rate never fell below ${r.low.toFixed(1)}°F a minute.` };
  if (r.low > 0) return { title: 'Nearly stalled', body: `You turned the heat up ${when}, and the rate still sank to ${r.low.toFixed(1)}°F a minute. Heat takes about a minute to act, so act sooner.` };
  const crashed = r.low < -1.5;
  const zero = r.zeroAt === null ? '' : ` ${seconds(r.zeroAt - r.crack)} after first crack`;
  if (r.raisedAt === null) return { title: crashed ? 'Crashed' : 'Stalled', body: `Left at ${cut}, the rate hit zero${zero} and the beans ${crashed ? 'started cooling' : 'stopped climbing'}. Turn the heat back up.` };
  return { title: crashed ? 'Crashed' : 'Stalled', body: `You turned the heat up ${when}, but the rate still hit zero${zero}. Heat takes about a minute to act, so act sooner.` };
}

// For progress: how far the lowest rate fell short of the floor, in tenths of a °F/min; 0 = passed.
const shortfall = (low: number, t: StallTry) => Math.max(0, t.floor - low) * 10;

export function TryStall({ drill, onLesson, onHome }: { drill: Drill & { try: StallTry }; onLesson: () => void; onHome: () => void }) {
  const t = drill.try;
  const [batch, setBatch] = useState(t.batch.first);
  const [heat, setHeat] = useState(Math.round(t.heat * 100));
  const [phase, setPhase] = useState<Phase>('ready');
  const [points, setPoints] = useState<RoastPoint[]>([]);
  const [crack, setCrack] = useState<number | null>(null);
  const [cut, setCut] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [previous, setPrevious] = useState<RoastPoint[] | null>(null);
  const heatRef = useRef(heat);
  const raisedRef = useRef<number | null>(null);
  const minuteRef = useRef(0);
  const frameRef = useRef(0);
  const [chartRef, { width, height }] = useChartSize();

  // The drum is set so this batch cracks near 9:00 at steady heat; the cut comes just before.
  const plan = useMemo(() => {
    const preheat = preheatFor(batch, t.heat, 9);
    const crackAt = simulate({ batch, preheat, heat: () => t.heat }).crack ?? 9;
    return { preheat, cutAt: crackAt - t.cutBefore };
  }, [batch, t.heat, t.cutBefore]);

  useEffect(() => () => cancelAnimationFrame(frameRef.current), []);

  const run = useCallback(() => {
    setPhase('running');
    setResult(null);
    setCut(false);
    raisedRef.current = null;
    heatRef.current = Math.round(t.heat * 100);
    setHeat(heatRef.current);
    let s = charge(batch, plan.preheat);
    let minute = 0;
    let cutDone = false;
    const trail: RoastPoint[] = [{ minute: 0, temp: s.probe, bean: s.bean }];
    let crackAt: number | null = null;
    let last = performance.now();
    setPoints(trail);
    setCrack(null);
    const tick = (now: number) => {
      const dtMinutes = Math.min(100, now - last) / (cutDone ? MS_PER_MINUTE_AFTER : MS_PER_MINUTE_BEFORE);
      last = now;
      if (!cutDone && minute >= plan.cutAt) {
        cutDone = true;
        heatRef.current = Math.round(t.cutTo * 100);
        setHeat(heatRef.current);
        setCut(true);
      }
      s = advance(s, heatRef.current / 100, dtMinutes * 60);
      minute += dtMinutes;
      minuteRef.current = minute;
      trail.push({ minute, temp: s.probe, bean: s.bean });
      if (crackAt === null && isCrack(trail, s.probe)) {
        crackAt = minute;
        setCrack(minute);
      }
      setPoints([...trail]);
      if (crackAt !== null && minute >= crackAt + t.dropAfter) {
        const r = { ...lowest(trail, crackAt), raisedAt: raisedRef.current, crack: crackAt };
        recordTry(drill.id, shortfall(r.low, t));
        setResult(r);
        setPhase('done');
      } else {
        frameRef.current = requestAnimationFrame(tick);
      }
    };
    frameRef.current = requestAnimationFrame(tick);
  }, [batch, plan, drill.id, t]);

  const reset = (nextBatch: number, keepPrevious: boolean) => {
    cancelAnimationFrame(frameRef.current);
    setPrevious(keepPrevious ? points : null);
    setBatch(nextBatch);
    setPoints([]);
    setCrack(null);
    setCut(false);
    setResult(null);
    setHeat(Math.round(t.heat * 100));
    setPhase('ready');
  };

  const changeHeat = (value: number) => {
    if (raisedRef.current === null && value > t.cutTo * 100) raisedRef.current = minuteRef.current;
    setHeat(value);
    heatRef.current = value;
  };

  const now = points[points.length - 1];
  const color = beanColor(now?.bean ?? 75);
  const { x, y } = roastScale(width, height);
  const ror = rorScale(height);
  const turning = points.length ? points.reduce((low, p) => (p.temp < low.temp ? p : low), points[0]) : null;
  const climbing = now && turning && now.minute > turning.minute + 0.25;
  const rorNow = climbing ? rateOfRise(points, now.minute) : null;
  const rorLine = climbing ? rorCurve(points, turning.minute, now.minute) : [];
  const cutPct = Math.round(t.cutTo * 100);

  let title = 'Your turn';
  let body = `Just before first crack, the heat drops to ${cutPct}%. Turn it back up in time to keep the rate at ${t.floor}°F a minute or more until the drop.`;
  if (phase === 'running') {
    if (!cut) {
      title = 'Heading for first crack';
      body = 'Fast-forwarding. Get ready to take the heat.';
    } else if (crack === null) {
      title = `Heat cut to ${cutPct}%`;
      body = 'First crack is seconds away. Turn the heat back up before the rate sinks.';
    } else {
      title = `First crack, ${clock(now.minute - crack)} in`;
      body = `Keep the rate above ${t.floor}°F a minute. The roast drops ${clock(t.dropAfter)} after first crack.`;
    }
  }
  if (phase === 'done' && result) ({ title, body } = verdict(result, t));

  // The floor, drawn from the cut to the drop.
  const floorFrom = plan.cutAt, floorTo = plan.cutAt + t.cutBefore + t.dropAfter;

  return (
    <main className="flex h-dvh min-h-[560px] flex-col overflow-hidden" style={{ backgroundColor: color, color: INK }}>
      <h1 className="sr-only">{drill.title}: your turn</h1>
      <div className="mx-auto flex w-full max-w-xl items-start justify-between px-6 pt-6 tabular-nums">
        <div>
          <div className="text-6xl font-semibold leading-none tracking-tight">{rorNow === null ? '–' : rorNow.toFixed(1)}<span className="text-3xl">°F/min</span></div>
          <div className="mt-2 text-lg">rate of rise{now && phase !== 'ready' && <>, beans at <span className="font-semibold">{Math.round(now.temp)}°F</span></>}</div>
        </div>
        <div className="max-w-[9rem] text-right text-lg leading-tight"><DrillTitle id={drill.id}>{drill.title}</DrillTitle><br /><span className="opacity-75">{clock(now?.minute ?? 0)} · {batch} g</span></div>
      </div>

      <div ref={chartRef} className="relative mx-auto min-h-0 w-full max-w-3xl flex-1 overflow-hidden">
        <svg width={width} height={height} className="absolute inset-0" aria-hidden="true">
          <MinuteTicks x={x} height={height} minutes={[3, 6, 9, 12]} />
          <line x1={x(floorFrom)} x2={x(floorTo)} y1={ror(t.floor)} y2={ror(t.floor)} stroke={INK} strokeWidth={2} strokeOpacity={0.5} />
          <text x={x(floorFrom) - 6} y={ror(t.floor) + 5} fontSize={13} fill={INK} textAnchor="end">{t.floor}°F/min</text>
          {previous && <path d={pointsPath(previous, x, y)} fill="none" stroke={INK} strokeOpacity={0.3} strokeWidth={5} strokeLinecap="round" />}
          <RorCurve points={rorLine} x={x} height={height} />
          {points.length > 1 && <path d={pointsPath(points, x, y)} fill="none" stroke={INK} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />}
          {crack !== null && <Mark x={x(crack)} y={y(CRACK_TEMP)} label="First crack" color={color} above />}
          {now && phase === 'running' && <Bean x={x(now.minute)} y={y(now.temp)} color={color} />}
        </svg>
      </div>

      <div className="mx-auto grid w-full max-w-xl gap-1 px-6 text-lg">
        <Slider label="Heat" value={heat} min={0} max={100} unit="%" locked={phase === 'running' && cut ? undefined : 'Locked'} onChange={changeHeat} ground={color} />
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
            <NavButton onClick={() => reset(t.batch.min + Math.round((Math.random() * (t.batch.max - t.batch.min)) / 50) * 50, false)} ground={color}>New batch</NavButton>
            <NavButton onClick={() => reset(batch, true)} primary ground={color}>Try again</NavButton>
          </>
        )}
      </nav>
    </main>
  );
}
