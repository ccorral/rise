'use client';

import {
  AirTrack, INK, Mark, MinuteTicks, airScale, RorCurve, TargetBand, rorScale, beanColor, clamp, clock, pointsPath, roastScale, useChartSize,
  type Point,
} from './chart';
import { DrillTitle } from './DrillTitle';
import { useEffect, useRef, useState } from 'react';
import { CrackAudio } from './crackAudio';
import { useSwipeSteps } from './useSwipeSteps';
import { probeAt, stepAt } from '@/lib/drills/airLogs';
import { levelFor, runsFor, type Drill, type Setting } from '@/lib/drills/catalog';
import { CRACK_TEMP, landmarks, rateOfRise, rorCurve, type Landmark, type Phase, type Run } from '@/lib/drills/sim';

const GROUND = beanColor(326);
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

function morph(a: Run, b: Run, k: number): Point[] {
  const n = Math.max(a.points.length, b.points.length);
  const out: Point[] = [];
  for (let i = 0; i < n; i++) {
    const pa = a.points[Math.min(i, a.points.length - 1)];
    const pb = b.points[Math.min(i, b.points.length - 1)];
    out.push({ minute: lerp(pa.minute, pb.minute, k), temp: lerp(pa.temp, pb.temp, k) });
  }
  return out;
}

function morphPoints(a: Point[], b: Point[], k: number): Point[] {
  const n = Math.max(a.length, b.length);
  return Array.from({ length: n }, (_, i) => {
    const pa = a[Math.min(i, a.length - 1)], pb = b[Math.min(i, b.length - 1)];
    return { minute: lerp(pa.minute, pb.minute, k), temp: lerp(pa.temp, pb.temp, k) };
  });
}

function blendSettings(a: Setting[], b: Setting[], k: number): Setting[] {
  return a.map((s, i) => {
    const t = b[i];
    if (typeof s.value === 'number' && typeof t.value === 'number') return { ...s, value: lerp(s.value, t.value, k) };
    return k < 0.5 ? s : t;
  });
}

const showSetting = (s: Setting) => (typeof s.value === 'string' ? s.value : s.clock ? clock(s.value) : `${Math.round(s.value)}${s.unit ?? ''}`);

// What the big number says: crack time against its window, or time since crack.
function headline(drill: Drill, run: Run, value: number) {
  if (drill.headline === 'crack') {
    const t = drill.try.kind === 'crack-window' ? drill.try.target : { from: 0, to: Infinity };
    return { label: `first crack${value < t.from ? ', early' : value > t.to ? ', late' : ', on target'}`, value };
  }
  if (drill.try.kind === 'listen') return { label: 'since first crack', value };
  if (drill.try.kind === 'drop' && drill.try.levels) {
    return { label: value < 0.2 ? 'since first crack' : `since crack: ${levelFor(value, drill.try.levels)}`, value };
  }
  const window = drill.try.kind === 'drop' ? drill.try.development : { from: 0, to: Infinity };
  const label = value < 0.2 ? 'since first crack' : value < window.from ? 'since crack, too short' : value > window.to ? 'since crack, too long' : 'since crack, on target';
  return { label, value };
}

const LANDMARK_NAMES: Record<Landmark, string> = {
  charge: 'charge', turning: 'turning point', rorPeak: 'at its peak', dryEnd: 'drying ends', crack: 'first crack', drop: 'drop',
};
const PHASE_NAMES: Record<Phase, string> = { drying: 'drying', browning: 'browning', development: 'development' };

const headlineValue = (drill: Drill, run: Run) => {
  if (drill.headline === 'crack') return run.crack ?? 13;
  return run.points[run.points.length - 1].minute - (run.crack ?? 0);
};

// Plays a step's first-crack sound. Remounted per step, so leaving a step stops it.
function SoundButton({ sound, batch }: { sound: { from: number; seconds: number }; batch: number }) {
  const [playing, setPlaying] = useState(false);
  const [unsupported, setUnsupported] = useState(false);
  const session = useRef<{ stop: () => void } | null>(null);
  const timer = useRef(0);
  const stop = () => {
    session.current?.stop();
    session.current = null;
    clearTimeout(timer.current);
    setPlaying(false);
  };
  useEffect(() => () => { session.current?.stop(); clearTimeout(timer.current); }, []);
  const play = () => {
    const audio = CrackAudio.get();
    if (!audio) return setUnsupported(true);
    // Start the clip a beat before its first pop, so the drum is already turning.
    session.current = audio.play({ crackAt: audio.now + 0.4 - sound.from, from: sound.from, to: sound.from + sound.seconds, batch });
    setPlaying(true);
    timer.current = window.setTimeout(stop, (sound.seconds + 0.6) * 1000);
  };
  if (unsupported) return <p className="text-lg">This browser can’t play the sound.</p>;
  return (
    <button
      type="button"
      onClick={playing ? stop : play}
      className="min-h-12 rounded-lg border-[3px] px-4 text-lg font-semibold outline-offset-2 focus-visible:outline-3"
      style={{ borderColor: INK }}
    >
      {playing ? '■ Stop' : '▶ Play the sound'}
    </button>
  );
}

export function Lesson({ drill, onYourTurn, onHome }: { drill: Drill; onYourTurn: () => void; onHome: () => void }) {
  const beats = drill.beats;
  const last = beats.length - 1;
  const runs = runsFor(drill);
  const [chartRef, { width, height }] = useChartSize();
  const stepWidth = clamp(width * 0.6, 180, 340);
  const { position, step, handlers, current } = useSwipeSteps(beats.length, stepWidth);

  const story = clamp(position, 0, last);
  const from = Math.floor(story);
  const to = Math.min(last, from + 1);
  const k = story - from;
  const line = morph(runs.main[from], runs.main[to], k);
  const end = line[line.length - 1];
  const value = lerp(headlineValue(drill, runs.main[from]), headlineValue(drill, runs.main[to]), k);
  const head = headline(drill, runs.main[from], value);
  const settingsOf = (i: number) => {
    const s = beats[i].settings;
    return typeof s === 'function' ? s(runs.main[i]) : s;
  };
  const settings = blendSettings(settingsOf(from), settingsOf(to), k);
  // A step can bring its own band (minutes after first crack), or hide it; the nearest step decides.
  const nearest = beats[Math.round(story)];
  const target = nearest.band === undefined
    ? drill.target(runs.main[0])
    : nearest.band && { from: (runs.main[0].crack ?? 9) + nearest.band.from, to: (runs.main[0].crack ?? 9) + nearest.band.to };
  const levels = drill.try.kind === 'drop' ? drill.try.levels : undefined;
  const bandLabel = levels && nearest.band ? levelFor((nearest.band.from + nearest.band.to) / 2, levels) : undefined;
  const { x, y } = roastScale(width, height);
  const nearness = (i: number) => clamp(1 - Math.abs(story - i) * 1.6, 0, 1);
  const crackMinute = lerp(runs.main[from].crack ?? 13, runs.main[to].crack ?? 13, k);

  // A 'landmark' drill: the headline and a marker glide from one step's landmark to the next.
  const isLandmark = drill.headline === 'landmark';
  const isRor = drill.headline === 'ror';
  const isProbe = drill.headline === 'probe';
  const isAir = drill.headline === 'air';
  const showRorCurves = isRor || drill.rorCurves === true;
  const focusPoint = (i: number) => landmarks(runs.main[i])[beats[i].focus ?? 'drop'];
  // An 'air' drill: the minute each step is about, on the logged roast, and the air setting then.
  const atOf = (i: number) => beats[i].at ?? 0;
  const atMinute = lerp(atOf(from), atOf(to), k);
  const airLog = nearest.log;
  const airValue = airLog ? stepAt(airLog.air, atOf(Math.round(story))) : 0;
  const focus = isAir && airLog ? { minute: atMinute, temp: probeAt(airLog, atMinute) } : isLandmark || isRor || isProbe ? { minute: lerp(focusPoint(from).minute, focusPoint(to).minute, k), temp: lerp(focusPoint(from).temp, focusPoint(to).temp, k) } : null;
  // A 'ror' drill: the rate of rise at the focus, and its curve, glide between steps too.
  // At the turning point a trailing window still reads the fall after charge, so it shows as zero
  // there; elsewhere a falling temperature shows as a negative rate.
  const rorAt = (i: number) => {
    const r = rateOfRise(runs.main[i].points, focusPoint(i).minute);
    return beats[i].focus === 'turning' ? Math.max(0, r) : r;
  };
  const rorValue = isRor ? lerp(rorAt(from), rorAt(to), k) : 0;
  const rorOf = (run: Run) => rorCurve(run.points, run.turning.minute, run.points[run.points.length - 1].minute);
  const rorLine = showRorCurves ? morphPoints(rorOf(runs.main[from]), rorOf(runs.main[to]), k) : [];
  const ror = rorScale(height);
  // A 'probe' drill: where the beans really are, against what the probe reads.
  const beanAt = (i: number) => {
    const p = focusPoint(i);
    return runs.main[i].points[Math.min(runs.main[i].points.length - 1, Math.round(p.minute * 60))].bean;
  };
  const beanFocus = isProbe && focus ? lerp(beanAt(from), beanAt(to), k) : 0;
  const gap = beanFocus - (focus?.temp ?? 0);
  const beanLine = isProbe ? morphPoints(runs.main[from].points.map((p) => ({ minute: p.minute, temp: p.bean })), runs.main[to].points.map((p) => ({ minute: p.minute, temp: p.bean })), k) : [];
  const marks = isLandmark ? landmarks(runs.main[0]) : null;
  const phaseSpan = (p: Phase) => marks && (p === 'drying' ? [marks.charge, marks.dryEnd] : p === 'browning' ? [marks.dryEnd, marks.crack] : [marks.crack, marks.drop]);
  const shaded = isLandmark && nearest.phase ? phaseSpan(nearest.phase) : null;

  return (
    <main className="flex h-dvh min-h-[560px] flex-col overflow-hidden" style={{ backgroundColor: GROUND, color: INK }}>
      <h1 className="sr-only">{drill.title}: lesson</h1>
      <div className="flex w-full flex-1 cursor-grab touch-pan-y select-none flex-col active:cursor-grabbing" {...handlers}>
        <div className="mx-auto flex w-full max-w-xl items-start justify-between px-6 pt-6 tabular-nums">
          <div>
            {isAir ? (
              <>
                <div className="text-6xl font-semibold leading-none tracking-tight">{airValue}%</div>
                <div className="mt-2 text-lg">air at {clock(atMinute)}</div>
              </>
            ) : isProbe && focus ? (
              <>
                <div className="text-6xl font-semibold leading-none tracking-tight">{Math.abs(Math.round(gap))}°F</div>
                <div className="mt-2 text-lg">{Math.abs(gap) < 1.5 ? 'beans = probe' : gap > 0 ? 'beans ahead' : 'beans behind'}, {LANDMARK_NAMES[nearest.focus ?? 'drop']}</div>
              </>
            ) : isRor ? (
              <>
                <div className="text-6xl font-semibold leading-none tracking-tight">{Math.round(rorValue) < 0 ? '−' : ''}{Math.abs(Math.round(rorValue))}<span className="text-3xl">°F/min</span></div>
                <div className="mt-2 text-lg">rate of rise, {LANDMARK_NAMES[nearest.focus ?? 'drop']}</div>
              </>
            ) : focus ? (
              <>
                <div className="text-6xl font-semibold leading-none tracking-tight">{Math.round(focus.temp)}°F</div>
                <div className="mt-2 text-lg">{LANDMARK_NAMES[nearest.focus ?? 'drop']}, {clock(focus.minute)}</div>
              </>
            ) : (
              <>
                <div className="text-6xl font-semibold leading-none tracking-tight">{clock(head.value)}</div>
                <div className="mt-2 text-lg">{head.label}</div>
              </>
            )}
          </div>
          <div className="max-w-[9rem] text-right text-lg leading-tight"><DrillTitle id={drill.id}>{drill.title}</DrillTitle></div>
        </div>

        <div ref={chartRef} className="relative mx-auto min-h-0 w-full max-w-3xl flex-1 overflow-hidden">
          <svg width={width} height={height} className="absolute inset-0" aria-hidden="true">
            {shaded && <TargetBand from={shaded[0].minute} to={shaded[1].minute} x={x} height={height} label={PHASE_NAMES[nearest.phase!]} />}
            {target && <TargetBand from={target.from} to={target.to} x={x} height={height} label={bandLabel} />}
            <MinuteTicks x={x} height={height} minutes={[3, 6, 9, 12]} />
            {beats.map((beat, i) => {
              const ghost = runs.compare[i];
              const o = nearness(i);
              if (!ghost || !beat.compare || o === 0) return null;
              return (
                <g key={`ghost-${i}`} opacity={o}>
                  <path d={pointsPath(ghost.points, x, y)} fill="none" stroke={INK} strokeOpacity={0.35} strokeWidth={4} strokeLinecap="round" />
                  {/* A legend: lines this close together leave no room for labels on them. */}
                  <g transform="translate(52 52)" fontSize={15} fill={INK}>
                    <line x1={0} x2={26} y1={0} y2={0} stroke={INK} strokeWidth={6} strokeLinecap="round" />
                    <text x={36} y={5}>{beat.compare.mainLabel}</text>
                    <line x1={0} x2={26} y1={26} y2={26} stroke={INK} strokeOpacity={0.35} strokeWidth={4} strokeLinecap="round" />
                    <text x={36} y={31}>{beat.compare.label}</text>
                  </g>
                </g>
              );
            })}
            <path d={pointsPath(line, x, y)} fill="none" stroke={INK} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
            {beats.map((beat, i) => beat.showDip && (
              <g key={`dip-${i}`}>
                <Mark x={x(runs.main[i].turning.minute)} y={y(runs.main[i].turning.temp)} label={`${Math.round(runs.main[i].turning.temp)}°F`} color={GROUND} opacity={nearness(i)} />
                {runs.compare[i] && (
                  <g opacity={nearness(i) * 0.7}>
                    <circle cx={x(runs.compare[i]!.turning.minute)} cy={y(runs.compare[i]!.turning.temp)} r={6} fill={GROUND} stroke={INK} strokeWidth={3} />
                    <text x={x(runs.compare[i]!.turning.minute) + 14} y={y(runs.compare[i]!.turning.temp) + 5} fontSize={14} fill={INK}>{Math.round(runs.compare[i]!.turning.temp)}°F</text>
                  </g>
                )}
              </g>
            ))}
            {showRorCurves && beats.map((beat, i) => {
              const ghost = runs.compare[i];
              const o = nearness(i);
              return ghost && beat.compare && o > 0 ? <RorCurve key={`ror-ghost-${i}`} points={rorOf(ghost)} x={x} height={height} label="" opacity={o * 0.35} /> : null;
            })}
            {showRorCurves && <RorCurve points={rorLine} x={x} height={height} />}
            {isProbe && (
              <g>
                <path d={pointsPath(beanLine, x, y)} fill="none" stroke={INK} strokeWidth={3} strokeDasharray="10 7" strokeLinecap="round" />
                {beanLine.length > 0 && (() => {
                  // Label the beans' line where it's clear of the probe's: early, above it.
                  const at = beanLine[Math.min(beanLine.length - 1, Math.round(2.6 * 60))];
                  return <text x={x(at.minute) - 4} y={y(at.temp) - 14} fontSize={14} fill={INK} textAnchor="end">beans</text>;
                })()}
              </g>
            )}
            {isAir && airLog && (
              <g>
                <AirTrack steps={airLog.air} end={airLog.events.drop} x={x} height={height} />
                <Mark x={x(airLog.events.firstCrack)} y={y(probeAt(airLog, airLog.events.firstCrack))} label="First crack" color={GROUND} />
              </g>
            )}
            {isAir && airLog && focus
              ? (
                <g>
                  <line x1={x(focus.minute)} x2={x(focus.minute)} y1={y(focus.temp)} y2={airScale(height)(airValue)} stroke={INK} strokeOpacity={0.3} strokeWidth={2} />
                  <circle cx={x(focus.minute)} cy={y(focus.temp)} r={9} fill={INK} />
                  <circle cx={x(focus.minute)} cy={airScale(height)(airValue)} r={7} fill={INK} />
                </g>
              )
              : isProbe && focus
              ? (
                <g>
                  <line x1={x(focus.minute)} x2={x(focus.minute)} y1={y(focus.temp)} y2={y(Math.max(200, beanFocus))} stroke={INK} strokeOpacity={0.4} strokeWidth={2} />
                  <circle cx={x(focus.minute)} cy={y(focus.temp)} r={9} fill={INK} />
                  {beanFocus >= 200 && <circle cx={x(focus.minute)} cy={y(beanFocus)} r={7} fill={GROUND} stroke={INK} strokeWidth={3} />}
                </g>
              )
              : isRor && focus
              ? (
                <g>
                  <line x1={x(focus.minute)} x2={x(focus.minute)} y1={y(focus.temp)} y2={ror(Math.max(0, rorValue))} stroke={INK} strokeOpacity={0.3} strokeWidth={2} />
                  <circle cx={x(focus.minute)} cy={y(focus.temp)} r={6} fill={GROUND} stroke={INK} strokeWidth={3} />
                  <circle cx={x(focus.minute)} cy={ror(Math.max(0, rorValue))} r={9} fill={INK} />
                </g>
              )
              : focus
              ? <circle cx={x(focus.minute)} cy={y(focus.temp)} r={9} fill={INK} />
              : drill.headline === 'crack'
              ? <circle cx={x(crackMinute)} cy={y(CRACK_TEMP)} r={9} fill={INK} />
              : (
                <g>
                  <Mark x={x(crackMinute)} y={y(CRACK_TEMP)} label="First crack" color={GROUND} />
                  <circle cx={x(end.minute)} cy={y(end.temp)} r={9} fill={INK} />
                </g>
              )}
          </svg>
        </div>

        <dl className="mx-auto grid w-full max-w-xl grid-cols-3 gap-3 px-6 text-lg tabular-nums">
          {settings.map((s) => (
            <div key={s.label}><dt className="text-base opacity-75">{s.label}</dt><dd className="font-semibold leading-tight">{showSetting(s)}</dd></div>
          ))}
        </dl>

        <div className="mx-auto mt-5 grid min-h-36 w-full max-w-xl shrink-0 overflow-hidden">
          {beats.map((beat, i) => (
            <div
              key={beat.title}
              aria-hidden={i !== current}
              className="col-start-1 row-start-1 px-6"
              style={{ transform: `translateX(${(i - position) * stepWidth}px)`, opacity: clamp(1 - Math.abs(i - story) * 2.2, 0, 1) }}
            >
              <h2 className="text-balance text-[1.75rem] font-semibold leading-[1.1] tracking-tight">{beat.title}</h2>
              <p className="mt-3 max-w-[42ch] text-lg leading-snug">{beat.body}</p>
            </div>
          ))}
        </div>
      </div>

      {beats.some((b) => b.sound) && (
        <div className="mx-auto flex h-14 w-full max-w-xl items-center px-6">
          {beats[current].sound && <SoundButton key={current} sound={beats[current].sound!} batch={beats[current].setup.batch} />}
        </div>
      )}

      <p className="sr-only" aria-live="polite">{beats[current].title}. {beats[current].body}</p>

      <nav aria-label="Lesson steps" className="mx-auto flex w-full max-w-xl items-center justify-between px-6 pb-6">
        {current === 0
          ? <button type="button" onClick={onHome} className="min-h-12 min-w-20 rounded-lg text-left text-lg font-semibold outline-offset-2 focus-visible:outline-3">Drills</button>
          : <button type="button" onClick={() => step(-1)} className="min-h-12 min-w-20 rounded-lg text-left text-lg font-semibold outline-offset-2 focus-visible:outline-3">Back</button>}
        <span className="text-lg tabular-nums">{current === 0 ? 'Swipe left' : `${current + 1} of ${beats.length}`}</span>
        <button
          type="button"
          onClick={() => (current === last ? onYourTurn() : step(1))}
          className="min-h-12 min-w-20 rounded-lg px-4 text-lg font-semibold outline-offset-2 focus-visible:outline-3"
          style={{ backgroundColor: INK, color: GROUND }}
        >
          {current === last ? 'Your turn' : 'Next'}
        </button>
      </nav>
    </main>
  );
}
