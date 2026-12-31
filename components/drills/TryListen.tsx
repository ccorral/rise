'use client';

import { useEffect, useRef, useState } from 'react';
import { CrackAudio } from './crackAudio';
import { Bean, INK, Mark, MinuteTicks, beanColor, clock, pointsPath, roastScale, useChartSize } from './chart';
import { DrillTitle } from './DrillTitle';
import { RateDrill } from './Feedback';
import { NavButton } from './Slider';
import type { Drill, ListenTry } from '@/lib/drills/catalog';
import { recordTry } from '@/lib/drills/progress';
import { CRACK_TEMP, preheatFor, simulate, type Run } from '@/lib/drills/sim';

// The roast fast-forwards to somewhere 15 to 40 s before first crack, then plays in real time
// with the numbers hidden, so the only way to call first crack is to hear it.
const MS_PER_MINUTE = 1000;
const LEAD = { min: 8, max: 20 };  // seconds of real-time listening before the first pop: random, so it can’t be timed
const GIVE_UP = 12;                 // seconds after the first pop: the crack is rolling well before then
const between = (a: number, b: number) => a + Math.random() * (b - a);

type Stage = 'ready' | 'fast' | 'listening' | 'done';
type Result = { error: number | null }; // seconds after the first pop; null = never pressed
type Plan = { run: Run; crack: number; listenFrom: number; fastSeconds: number; startedAt: number; crackAt: number };

function verdict(r: Result, t: ListenTry) {
  if (r.error === null) return { title: 'Missed it', body: `First crack started ${GIVE_UP} s ago. Turn the sound up and listen for one sharp pop.` };
  const s = Math.abs(r.error).toFixed(1);
  if (r.error < t.window.from) return { title: 'Too soon', body: `You pressed ${s} s before the first pop. Wait until you hear it.` };
  if (r.error > t.window.to) return { title: 'A bit late', body: `You pressed ${s} s after the first pop. Go at the very first one, not when it rolls.` };
  return { title: 'Heard it', body: `You pressed ${s} s after the first pop. That’s first crack.` };
}

const offBy = (r: Result, t: ListenTry) =>
  r.error === null ? Infinity : Math.max(0, t.window.from - r.error, r.error - t.window.to);

export function TryListen({ drill, onLesson, onHome }: { drill: Drill & { try: ListenTry }; onLesson: () => void; onHome: () => void }) {
  const t = drill.try;
  const [batch, setBatch] = useState(t.batch.first);
  const [stage, setStage] = useState<Stage>('ready');
  const [plan, setPlan] = useState<Plan | null>(null);
  const [minute, setMinute] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const [captions, setCaptions] = useState(false);
  const [pops, setPops] = useState(0);
  const [noAudio, setNoAudio] = useState(false);
  const audioRef = useRef<CrackAudio | null>(null);
  const sessionRef = useRef<{ stop: () => void } | null>(null);
  const planRef = useRef<Plan | null>(null);
  const frameRef = useRef(0);
  const [chartRef, { width, height }] = useChartSize();

  const stopSound = (after = 0) => {
    const session = sessionRef.current;
    sessionRef.current = null;
    if (session) window.setTimeout(() => session.stop(), after);
  };
  useEffect(() => () => { cancelAnimationFrame(frameRef.current); sessionRef.current?.stop(); }, []);

  const finish = (r: Result) => {
    cancelAnimationFrame(frameRef.current);
    recordTry(drill.id, offBy(r, t));
    setResult(r);
    setStage('done');
    stopSound(r.error !== null && r.error >= 0 ? 1500 : 0); // let a good call hear the crack roll on
  };

  const start = (nextBatch: number) => {
    const audio = CrackAudio.get();
    if (!audio) { setNoAudio(true); return; }
    audioRef.current = audio;
    cancelAnimationFrame(frameRef.current);
    sessionRef.current?.stop();
    // First crack lands somewhere between 8 and 10 minutes, so the clock gives nothing away.
    const run = simulate({ batch: nextBatch, preheat: preheatFor(nextBatch, 0.75, between(8, 10)), heat: () => 0.75 }, 0.5);
    const crack = run.crack ?? 9;
    const listenFrom = crack - between(LEAD.min, LEAD.max) / 60;
    const fastSeconds = (listenFrom * MS_PER_MINUTE) / 1000;
    const startedAt = audio.now + 0.1;
    const crackAt = startedAt + fastSeconds + (crack - listenFrom) * 60;
    const next = { run, crack, listenFrom, fastSeconds, startedAt, crackAt };
    planRef.current = next;
    setPlan(next);
    setBatch(nextBatch);
    setResult(null);
    setPops(0);
    setMinute(0);
    setStage('fast');
    sessionRef.current = audio.play({ crackAt, from: 0, to: GIVE_UP + 2, batch: nextBatch, onPop: () => setPops((n) => n + 1) });

    // Drive the roast from the audio clock, so the picture and the pops agree.
    const tick = () => {
      const p = planRef.current!;
      const elapsed = Math.max(0, audio.now - p.startedAt);
      const fast = elapsed < p.fastSeconds;
      setMinute(fast ? (elapsed / p.fastSeconds) * p.listenFrom : p.listenFrom + (elapsed - p.fastSeconds) / 60);
      setStage((s) => (s === 'done' ? s : fast ? 'fast' : 'listening'));
      if (audio.now > p.crackAt + GIVE_UP) return finish({ error: null });
      frameRef.current = requestAnimationFrame(tick);
    };
    frameRef.current = requestAnimationFrame(tick);
  };

  const press = () => {
    const p = planRef.current, audio = audioRef.current;
    if (!p || !audio) return;
    finish({ error: audio.now - p.crackAt });
  };

  const running = stage === 'fast' || stage === 'listening';
  const pressedAt = plan && result?.error != null ? plan.crack + result.error / 60 : null;
  const endMinute = plan ? (stage === 'done' ? pressedAt ?? plan.crack + GIVE_UP / 60 : minute) : 0;
  const points = plan ? plan.run.points.filter((pt) => pt.minute <= Math.min(endMinute, plan.run.points[plan.run.points.length - 1].minute)) : [];
  const now = points[points.length - 1];
  const color = beanColor(now?.bean ?? 75);
  const { x, y } = roastScale(width, height);

  let title = 'Your turn';
  let body = noAudio
    ? 'This browser can’t play the sound, so this drill won’t work here.'
    : `Sound on. This ${batch} g batch roasts with the numbers hidden. Press Crack! at the first pop.`;
  if (stage === 'fast') { title = 'Fast-forwarding…'; body = 'Get ready. It slows to real time before first crack.'; }
  if (stage === 'listening') { title = 'Listening…'; body = 'Press Crack! at the first pop you hear.'; }
  if (stage === 'done' && result) ({ title, body } = verdict(result, t));

  return (
    <main className="flex h-dvh min-h-[560px] flex-col overflow-hidden" style={{ backgroundColor: color, color: INK }}>
      <h1 className="sr-only">{drill.title}: your turn</h1>
      <div className="mx-auto flex w-full max-w-xl items-start justify-between px-6 pt-6 tabular-nums">
        <div>
          {/* The numbers stay hidden until the call is made: this drill is about the ears. */}
          <div className="text-6xl font-semibold leading-none tracking-tight">{running ? '—' : `${Math.round(now?.temp ?? 75)}°F`}</div>
          <div className="mt-2 text-lg">{running ? 'numbers hidden' : 'bean probe'}</div>
        </div>
        <div className="max-w-[9rem] text-right text-lg leading-tight"><DrillTitle id={drill.id}>{drill.title}</DrillTitle><br /><span className="opacity-75">{running ? '–:–– · ' : `${clock(now?.minute ?? 0)} · `}{batch} g</span></div>
      </div>

      <div ref={chartRef} className="relative mx-auto min-h-0 w-full max-w-3xl flex-1 overflow-hidden">
        {running && captions && pops > 0 && (
          <span key={pops} aria-hidden="true" className="pop-flash absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-5xl font-semibold">pop</span>
        )}
        {stage === 'done' && (
          <svg width={width} height={height} className="absolute inset-0" aria-hidden="true">
            <MinuteTicks x={x} height={height} minutes={[3, 6, 9, 12]} />
            {points.length > 1 && <path d={pointsPath(points, x, y)} fill="none" stroke={INK} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />}
            {plan && <Mark x={x(plan.crack)} y={y(CRACK_TEMP)} label="First pop" color={color} />}
            {now && pressedAt !== null && <Bean x={x(now.minute)} y={y(now.temp)} color={color} />}
          </svg>
        )}
      </div>

      {stage === 'ready' && (
        <label className="mx-auto flex w-full max-w-xl items-center gap-3 px-6 text-lg">
          <input type="checkbox" checked={captions} onChange={(e) => setCaptions(e.target.checked)} className="size-6 accent-current" />
          Can’t use sound? Show each pop on screen
        </label>
      )}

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
        {running && (
          <button
            type="button"
            onClick={press}
            className="min-h-14 w-full rounded-lg text-xl font-semibold outline-offset-2 focus-visible:outline-3"
            style={{ backgroundColor: INK, color }}
          >
            Crack!
          </button>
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
