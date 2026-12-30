'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Bean, INK, Mark, MinuteTicks, TargetBand, beanColor, clock, pointsPath, roastScale, useChartSize } from './chart';
import { DrillTitle } from './DrillTitle';
import { RateDrill } from './Feedback';
import { NavButton } from './Slider';
import { levelFor, type Drill, type DropTry, type RoastLevel, type Window } from '@/lib/drills/catalog';
import { recordTry } from '@/lib/drills/progress';
import { noteFor } from '@/lib/drills/notes';
import { CRACK_TEMP, advance, charge, isCrack, preheatFor, rateOfRise, type RoastPoint } from '@/lib/drills/sim';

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

// For a drill with roast levels: did the drop land on the level asked for?
function levelVerdict(development: number, level: RoastLevel, levels: RoastLevel[], droppedForYou: boolean) {
  const { from, to } = level.development;
  if (droppedForYou) return { title: 'Way too long', body: `The roast ran ${clock(development)} past first crack, so it was dropped for you. ${level.name} is ${clock(from)} to ${clock(to)} after first crack.` };
  const reached = levelFor(development, levels);
  if (reached === level.name) return { title: `${level.name}, right on`, body: `You dropped ${clock(development)} after first crack, inside ${level.name}.` };
  if (development < from) return { title: 'Too soon', body: `You dropped ${clock(development)} after first crack: that’s ${reached}. ${level.name} starts at ${clock(from)}.` };
  return { title: 'Too long', body: `You dropped ${clock(development)} after first crack: that’s ${reached}. ${level.name} ends at ${clock(to)}.` };
}

// Development as a share of the whole roast, which some roasters aim for instead of a time.
const share = (development: number, crack: number) => `That’s ${Math.round((development / (crack + development)) * 100)}% of the roast.`;

function verdict(development: number, crack: number, t: DropTry, droppedForYou: boolean) {
  if (droppedForYou) return { title: 'Way too long', body: `The roast ran ${clock(development)} past first crack, so it was dropped for you. Aim for ${clock(t.development.from)} to ${clock(t.development.to)}.` };
  if (development < t.development.from) return { title: 'Too soon', body: `You dropped ${clock(development)} after first crack, ${seconds(t.development.from - development)} early for this roast, so it could taste grassy and sour. ${share(development, crack)}` };
  if (development > t.development.to) return { title: 'Too long', body: `You dropped ${clock(development)} after first crack, ${seconds(development - t.development.to)} late for this roast, so the bright flavors would start to fade. ${share(development, crack)}` };
  return { title: 'Nicely developed', body: `You dropped ${clock(development)} after first crack, inside the window. ${share(development, crack)}` };
}

type Phase = 'ready' | 'running' | 'done';

export function TryDrop({ drill, onLesson, onHome }: { drill: Drill & { try: DropTry }; onLesson: () => void; onHome: () => void }) {
  const t = drill.try;
  const [batch, setBatch] = useState(t.batch.first);
  const [levelIndex, setLevelIndex] = useState(0);
  const level = t.levels?.[levelIndex];
  const aim: Window = level?.development ?? t.development;
  const [phase, setPhase] = useState<Phase>('ready');
  const [points, setPoints] = useState<RoastPoint[]>([]);
  const [crack, setCrack] = useState<number | null>(null);
  const [result, setResult] = useState<{ development: number; rise: number; ror: number; forYou: boolean } | null>(null);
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
    let crackTemp = CRACK_TEMP;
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
        crackTemp = s.probe;
        setCrack(minute);
      }
      setPoints([...trail]);
      const forYou = crackAt !== null && minute >= crackAt + GIVE_UP_AFTER;
      if (crackAt !== null && (dropRef.current || forYou)) {
        const development = minute - crackAt;
        const offBy = Math.max(0, aim.from - development, development - aim.to) * 60;
        recordTry(drill.id, offBy);
        setResult({ development, rise: s.probe - crackTemp, ror: rateOfRise(trail, minute), forYou });
        setPhase('done');
      } else {
        frameRef.current = requestAnimationFrame(tick);
      }
    };
    frameRef.current = requestAnimationFrame(tick);
  }, [batch, drill.id, aim]);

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
  let body = level
    ? `Pick a level, then press Drop when this ${batch} g batch reaches it.`
    : `This ${batch} g batch roasts on its own. Your job is the end: press Drop when it’s been roasting long enough after first crack.`;
  if (phase === 'running') {
    title = sinceCrack === null ? 'Waiting for first crack' : `${clock(sinceCrack)} since first crack`;
    body = sinceCrack === null ? 'Fast-forwarding to the part that matters.' : level ? `Press Drop at ${level.name}.` : 'Press Drop when you think it’s ready.';
  }
  if (phase === 'done' && result) {
    ({ title, body } = level && t.levels
      ? levelVerdict(result.development, level, t.levels, result.forYou)
      : verdict(result.development, crack ?? 0, t, result.forYou));
  }

  const note = phase === 'done' && result ? noteFor(drill.id, { ...result, level: level?.name }) : null;

  return (
    <main className="flex h-dvh min-h-[560px] flex-col overflow-hidden" style={{ backgroundColor: color, color: INK }}>
      <h1 className="sr-only">{drill.title}: your turn</h1>
      <div className="mx-auto flex w-full max-w-xl items-start justify-between px-6 pt-6 tabular-nums">
        <div>
          <div className="text-6xl font-semibold leading-none tracking-tight">{Math.round(now?.temp ?? 75)}°F</div>
          <div className="mt-2 text-lg">bean probe</div>
        </div>
        <div className="max-w-[9rem] text-right text-lg leading-tight"><DrillTitle id={drill.id}>{drill.title}</DrillTitle><br /><span className="opacity-75">{clock(now?.minute ?? 0)} · {batch} g</span></div>
      </div>

      <div ref={chartRef} className="relative mx-auto min-h-0 w-full max-w-3xl flex-1 overflow-hidden">
        <svg width={width} height={height} className="absolute inset-0" aria-hidden="true">
          {crack !== null && <TargetBand from={crack + aim.from} to={crack + aim.to} x={x} height={height} label={level?.name} />}
          <MinuteTicks x={x} height={height} minutes={[3, 6, 9, 12]} />
          {previous && <path d={pointsPath(previous, x, y)} fill="none" stroke={INK} strokeOpacity={0.3} strokeWidth={5} strokeLinecap="round" />}
          {points.length > 1 && <path d={pointsPath(points, x, y)} fill="none" stroke={INK} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />}
          {crack !== null && <Mark x={x(crack)} y={y(CRACK_TEMP)} label="First crack" color={color} />}
          {now && phase !== 'ready' && <Bean x={x(now.minute)} y={y(now.temp)} color={color} />}
        </svg>
      </div>

      {t.levels && (
        <fieldset className="mx-auto mt-3 flex w-full max-w-xl items-center gap-4 px-6 text-lg">
          <legend className="sr-only">Roast level to aim for</legend>
          <span className="w-28 font-semibold leading-tight" aria-hidden="true">Aim for</span>
          <span className="flex flex-1 gap-2">
            {t.levels.map((l, i) => (
              <button
                key={l.name}
                type="button"
                aria-pressed={i === levelIndex}
                disabled={phase === 'running'}
                onClick={() => { setLevelIndex(i); if (phase === 'done') reset(batch, false); }}
                className="min-h-12 flex-1 rounded-lg border-[3px] font-semibold outline-offset-2 focus-visible:outline-3 disabled:opacity-60"
                style={i === levelIndex ? { backgroundColor: INK, color, borderColor: INK } : { borderColor: INK }}
              >
                {l.name}
              </button>
            ))}
          </span>
        </fieldset>
      )}

      <div className="mx-auto mt-4 min-h-32 w-full max-w-xl shrink-0 px-6" aria-live="polite">
        <h2 className="text-balance text-[1.75rem] font-semibold leading-[1.1] tracking-tight tabular-nums">{title}</h2>
        <p className="mt-3 max-w-[42ch] text-lg leading-snug">{body}</p>
        {note && (
          <aside className="mt-3 rounded-xl border-[3px] px-4 py-3 text-base leading-snug" style={{ borderColor: INK }} aria-label="Coach’s note">
            <p className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider">
              <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 0Q9.2 6.8 16 8Q9.2 9.2 8 16Q6.8 9.2 0 8Q6.8 6.8 8 0Z" fill={INK} /></svg>
              Coach’s note<span className="font-normal normal-case tracking-normal opacity-70">· written with AI</span>
            </p>
            <p className="mt-1.5 tabular-nums">{note.text} <b>Next try:</b> {note.next}</p>
          </aside>
        )}
      </div>

      {phase === 'done' && <RateDrill key={note?.id} drillId={drill.id} noteId={note?.id} />}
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
