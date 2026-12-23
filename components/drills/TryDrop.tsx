'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Bean, INK, Mark, MinuteTicks, TargetBand, beanColor, clock, pointsPath, roastScale, useChartSize } from './chart';
import { NavButton } from './Slider';
import type { Drill, DropTry } from '@/lib/drills/catalog';
import { recordTry } from '@/lib/drills/progress';
import { CRACK_TEMP, advance, charge, isCrack, preheatFor, type RoastPoint } from '@/lib/drills/sim';

// Before first crack there's nothing to decide, so the roast fast-forwards; after it, it slows
// down so the timing is a real choice.
const MS_PER_MINUTE_BEFORE = 1500;
const MS_PER_MINUTE_AFTER = 6000;
const GIVE_UP_AFTER = 4; // minutes after crack, the roast is dropped for you
const HEAT = 0.75;

const seconds = (minutes: number) => {
  const s = Math.round(Math.abs(minutes) * 60);
  return s < 60 ? `${s} s` : clock(Math.abs(minutes));
};

function verdict(development: number, t: DropTry, droppedForYou: boolean) {
  if (droppedForYou) return { title: 'Way too long', body: `The roast ran ${clock(development)} past first crack, so it was dropped for you. Aim for ${clock(t.development.from)} to ${clock(t.development.to)}.` };
  if (development < t.development.from) return { title: 'Too soon', body: `You dropped ${clock(development)} after first crack, ${seconds(t.development.from - development)} early. The coffee would taste grassy and sour.` };
  if (development > t.development.to) return { title: 'Too long', body: `You dropped ${clock(development)} after first crack, ${seconds(development - t.development.to)} late. The sweetness would start to fade.` };
  return { title: 'Nicely developed', body: `You dropped ${clock(development)} after first crack, inside the window.` };
}

type Phase = 'ready' | 'running' | 'done';

export function TryDrop({ drill, onLesson, onHome }: { drill: Drill & { try: DropTry }; onLesson: () => void; onHome: () => void }) {
  const t = drill.try;
  const [batch, setBatch] = useState(t.batch.first);
  const [phase, setPhase] = useState<Phase>('ready');
  const [points, setPoints] = useState<RoastPoint[]>([]);
  const [crack, setCrack] = useState<number | null>(null);
  const [result, setResult] = useState<{ development: number; forYou: boolean } | null>(null);
  const [previous, setPrevious] = useState<RoastPoint[] | null>(null);
  const frameRef = useRef(0);
  const dropRef = useRef(false);
  const [chartRef, { width, height }] = useChartSize();

  useEffect(() => () => cancelAnimationFrame(frameRef.current), []);

  const run = useCallback(() => {
    setPhase('running');
    setResult(null);
    dropRef.current = false;
    // The drum is set so this batch cracks near 9 minutes: this drill is about the end.
    let s = charge(batch, preheatFor(batch, HEAT, 9));
    let minute = 0;
    const trail: RoastPoint[] = [{ minute: 0, temp: s.probe, bean: s.bean }];
    let crackAt: number | null = null;
    let last = performance.now();
    setPoints(trail);
    setCrack(null);
    const tick = (now: number) => {
      const elapsed = Math.min(100, now - last);
      last = now;
      const dtMinutes = elapsed / (crackAt === null ? MS_PER_MINUTE_BEFORE : MS_PER_MINUTE_AFTER);
      s = advance(s, HEAT, dtMinutes * 60);
      minute += dtMinutes;
      trail.push({ minute, temp: s.probe, bean: s.bean });
      if (crackAt === null && isCrack(trail, s.probe)) {
        crackAt = minute;
        setCrack(minute);
      }
      setPoints([...trail]);
      const forYou = crackAt !== null && minute >= crackAt + GIVE_UP_AFTER;
      if (crackAt !== null && (dropRef.current || forYou)) {
        const development = minute - crackAt;
        const offBy = Math.max(0, t.development.from - development, development - t.development.to) * 60;
        recordTry(drill.id, offBy);
        setResult({ development, forYou });
        setPhase('done');
      } else {
        frameRef.current = requestAnimationFrame(tick);
      }
    };
    frameRef.current = requestAnimationFrame(tick);
  }, [batch, drill.id, t]);

  const reset = (nextBatch: number, keepPrevious: boolean) => {
    cancelAnimationFrame(frameRef.current);
    setPrevious(keepPrevious ? points : null);
    setBatch(nextBatch);
    setPoints([]);
    setCrack(null);
    setResult(null);
    setPhase('ready');
  };

  const now = points[points.length - 1];
  const color = beanColor(now?.bean ?? 75);
  const { x, y } = roastScale(width, height);
  const sinceCrack = crack !== null && now ? now.minute - crack : null;

  let title = 'Your turn';
  let body = `This ${batch} g batch roasts on its own. Your job is the end: press Drop when it’s been roasting long enough after first crack.`;
  if (phase === 'running') {
    title = sinceCrack === null ? 'Waiting for first crack' : `${clock(sinceCrack)} since first crack`;
    body = sinceCrack === null ? 'Fast-forwarding to the part that matters.' : 'Press Drop when you think it’s ready.';
  }
  if (phase === 'done' && result) ({ title, body } = verdict(result.development, t, result.forYou));

  return (
    <main className="flex h-dvh min-h-[560px] flex-col overflow-hidden" style={{ backgroundColor: color, color: INK }}>
      <h1 className="sr-only">{drill.title}: your turn</h1>
      <div className="mx-auto flex w-full max-w-xl items-start justify-between px-6 pt-6 tabular-nums">
        <div>
          <div className="text-6xl font-semibold leading-none tracking-tight">{Math.round(now?.temp ?? 75)}°F</div>
          <div className="mt-2 text-lg">bean probe</div>
        </div>
        <div className="max-w-[9rem] text-right text-lg leading-tight">{drill.title}<br /><span className="opacity-75">{clock(now?.minute ?? 0)} · {batch} g</span></div>
      </div>

      <div ref={chartRef} className="relative mx-auto min-h-0 w-full max-w-3xl flex-1 overflow-hidden">
        <svg width={width} height={height} className="absolute inset-0" aria-hidden="true">
          {crack !== null && <TargetBand from={crack + t.development.from} to={crack + t.development.to} x={x} height={height} />}
          <MinuteTicks x={x} height={height} minutes={[3, 6, 9, 12]} />
          {previous && <path d={pointsPath(previous, x, y)} fill="none" stroke={INK} strokeOpacity={0.3} strokeWidth={5} strokeLinecap="round" />}
          {points.length > 1 && <path d={pointsPath(points, x, y)} fill="none" stroke={INK} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />}
          {crack !== null && <Mark x={x(crack)} y={y(CRACK_TEMP)} label="First crack" color={color} />}
          {now && phase !== 'ready' && <Bean x={x(now.minute)} y={y(now.temp)} color={color} />}
        </svg>
      </div>

      <div className="mx-auto mt-4 h-32 w-full max-w-xl shrink-0 px-6" aria-live="polite">
        <h2 className="text-balance text-[1.75rem] font-semibold leading-[1.1] tracking-tight tabular-nums">{title}</h2>
        <p className="mt-3 max-w-[42ch] text-lg leading-snug">{body}</p>
      </div>

      <nav aria-label="Drill" className="mx-auto flex w-full max-w-xl items-center justify-between gap-2 px-6 pb-6">
        {phase === 'ready' && (
          <>
            <NavButton onClick={onLesson} ground={color}>Lesson</NavButton>
            <NavButton onClick={run} primary ground={color}>Start roast</NavButton>
          </>
        )}
        {phase === 'running' && (
          <button
            type="button"
            disabled={crack === null}
            onClick={() => { dropRef.current = true; }}
            className="min-h-14 w-full rounded-lg text-xl font-semibold outline-offset-2 transition-opacity focus-visible:outline-3 disabled:opacity-40"
            style={{ backgroundColor: INK, color }}
          >
            Drop
          </button>
        )}
        {phase === 'done' && (
          <>
            <NavButton onClick={onHome} ground={color}>Drills</NavButton>
            <NavButton onClick={() => reset(t.batch.min + Math.round((Math.random() * (t.batch.max - t.batch.min)) / 25) * 25, false)} ground={color}>New batch</NavButton>
            <NavButton onClick={() => reset(batch, true)} primary ground={color}>Try again</NavButton>
          </>
        )}
      </nav>
    </main>
  );
}
