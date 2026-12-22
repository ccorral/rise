'use client';

import {
  INK, Mark, MinuteTicks, TargetBand, beanColor, clamp, clock, pointsPath, roastScale, useChartSize,
  type Point,
} from './chart';
import { CRACK_TEMP, TARGET, simulate, type Run, type Setup } from './sim';
import { useSwipeSteps } from './useSwipeSteps';

// Each step is a whole roast. Swiping morphs the line from one roast into the next.
type Beat = {
  setup: Setup;
  heatLabel: string;
  ghosts: { run: Run; label: string }[];
  showDip?: boolean;
  title: string;
  body: string;
};

const steady = (heat: number) => () => heat;
const TYPICAL = simulate({ batch: 500, preheat: 390, heat: steady(0.75) });
const BIG = simulate({ batch: 650, preheat: 390, heat: steady(0.75) });
const LATE_HEAT = simulate({ batch: 650, preheat: 390, heat: (m) => (m >= 6 ? 0.85 : 0.75) });

const BEATS: Beat[] = [
  {
    setup: { batch: 500, preheat: 390, heat: steady(0.75) }, heatLabel: '75%', ghosts: [],
    title: 'A typical batch cracks near 9 minutes',
    body: 'First crack is when the beans start to pop. Its timing shapes how the coffee tastes.',
  },
  {
    setup: { batch: 650, preheat: 390, heat: steady(0.75) }, heatLabel: '75%', ghosts: [{ run: TYPICAL, label: '500 g' }],
    title: 'Add more beans and it runs late',
    body: 'Same settings, a bigger batch. First crack slips past the target.',
  },
  {
    setup: { batch: 650, preheat: 390, heat: steady(0.75) }, heatLabel: '75%', ghosts: [{ run: TYPICAL, label: '500 g' }], showDip: true,
    title: 'More beans soak up more heat',
    body: 'Look at the dip after the beans go in. The bigger batch cools the drum further and climbs back slower.',
  },
  {
    setup: { batch: 650, preheat: 410, heat: steady(0.75) }, heatLabel: '75%', ghosts: [{ run: BIG, label: 'drum at 390°F' }],
    title: 'Start the drum hotter',
    body: 'Preheat 20°F more and the big batch cracks on time again.',
  },
  {
    setup: { batch: 650, preheat: 390, heat: (m) => (m >= 2 ? 0.85 : 0.75) }, heatLabel: '75% → 85% at 2:00', ghosts: [{ run: LATE_HEAT, label: 'same change at 6:00' }],
    title: 'Or add heat early',
    body: 'Turning the heat up to 85% at 2:00 puts it back on target. The same change at 6:00 leaves it late.',
  },
];
const RUNS = BEATS.map((b) => simulate(b.setup));
// What the dark line is, for the legend on steps that compare it with a faint one.
const SHORT_LABELS = ['', '650 g', '650 g', 'drum at 410°F', 'turned up at 2:00'];
const LAST = BEATS.length - 1;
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

export function LateLesson({ onYourTurn }: { onYourTurn: () => void }) {
  const [chartRef, { width, height }] = useChartSize();
  const stepWidth = clamp(width * 0.6, 180, 340);
  const { position, step, handlers, current } = useSwipeSteps(BEATS.length, stepWidth);

  const story = clamp(position, 0, LAST);
  const from = Math.floor(story);
  const to = Math.min(LAST, from + 1);
  const k = story - from;
  const line = morph(RUNS[from], RUNS[to], k);
  const crack = lerp(RUNS[from].crack ?? 13, RUNS[to].crack ?? 13, k);
  const batch = Math.round(lerp(BEATS[from].setup.batch, BEATS[to].setup.batch, k) / 5) * 5;
  const preheat = Math.round(lerp(BEATS[from].setup.preheat, BEATS[to].setup.preheat, k));
  const heatLabel = k < 0.5 ? BEATS[from].heatLabel : BEATS[to].heatLabel;
  const { x, y } = roastScale(width, height);
  const nearness = (i: number) => clamp(1 - Math.abs(story - i) * 1.6, 0, 1);
  const onTarget = crack >= TARGET.from && crack <= TARGET.to;

  return (
    <main className="flex h-dvh min-h-[560px] flex-col overflow-hidden" style={{ backgroundColor: GROUND, color: INK }}>
      <h1 className="sr-only">Why a roast runs late, and how to fix it</h1>
      <div className="flex w-full flex-1 cursor-grab touch-pan-y select-none flex-col active:cursor-grabbing" {...handlers}>
        <div className="mx-auto flex w-full max-w-xl items-start justify-between px-6 pt-6 tabular-nums">
          <div>
            <div className="text-6xl font-semibold leading-none tracking-tight">{clock(crack)}</div>
            <div className="mt-2 text-lg">first crack{onTarget ? ', on target' : crack > TARGET.to ? ', late' : ', early'}</div>
          </div>
          <div className="text-right text-lg leading-tight">{batch} g<br />of beans</div>
        </div>

        <div ref={chartRef} className="relative mx-auto min-h-0 w-full max-w-3xl flex-1 overflow-hidden">
          <svg width={width} height={height} className="absolute inset-0" aria-hidden="true">
            <TargetBand from={TARGET.from} to={TARGET.to} x={x} height={height} />
            <MinuteTicks x={x} height={height} minutes={[3, 6, 9, 12]} />
            {BEATS.map((beat, i) => beat.ghosts.map((g) => {
              const o = nearness(i);
              if (o === 0) return null;
              return (
                <g key={`${i}-${g.label}`} opacity={o}>
                  <path d={pointsPath(g.run.points, x, y)} fill="none" stroke={INK} strokeOpacity={0.35} strokeWidth={4} strokeLinecap="round" />
                  {/* Legend: lines this close together leave no room for labels on them. */}
                  <g transform="translate(52 52)" fontSize={15} fill={INK}>
                    <line x1={0} x2={26} y1={0} y2={0} stroke={INK} strokeWidth={6} strokeLinecap="round" />
                    <text x={36} y={5}>{SHORT_LABELS[i]}</text>
                    <line x1={0} x2={26} y1={26} y2={26} stroke={INK} strokeOpacity={0.35} strokeWidth={4} strokeLinecap="round" />
                    <text x={36} y={31}>{g.label}</text>
                  </g>
                </g>
              );
            }))}
            <path d={pointsPath(line, x, y)} fill="none" stroke={INK} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
            {BEATS.map((beat, i) => beat.showDip && (
              <g key={`dip-${i}`}>
                <Mark x={x(RUNS[i].turning.minute)} y={y(RUNS[i].turning.temp)} label={`${Math.round(RUNS[i].turning.temp)}°F`} color={GROUND} opacity={nearness(i)} />
                {beat.ghosts.map((g) => (
                  <g key={g.label} opacity={nearness(i) * 0.7}>
                    <circle cx={x(g.run.turning.minute)} cy={y(g.run.turning.temp)} r={6} fill={GROUND} stroke={INK} strokeWidth={3} />
                    <text x={x(g.run.turning.minute) + 14} y={y(g.run.turning.temp) + 5} textAnchor="start" fontSize={14} fill={INK}>{Math.round(g.run.turning.temp)}°F</text>
                  </g>
                ))}
              </g>
            ))}
            <circle cx={x(crack)} cy={y(CRACK_TEMP)} r={9} fill={INK} />
          </svg>
        </div>

        <dl className="mx-auto grid w-full max-w-xl grid-cols-3 gap-3 px-6 text-lg tabular-nums">
          <div><dt className="text-base opacity-75">Batch</dt><dd className="font-semibold">{batch} g</dd></div>
          <div><dt className="text-base opacity-75">Drum at start</dt><dd className="font-semibold">{preheat}°F</dd></div>
          <div><dt className="text-base opacity-75">Heat</dt><dd className="font-semibold leading-tight">{heatLabel}</dd></div>
        </dl>

        <div className="relative mx-auto mt-5 h-36 w-full max-w-xl shrink-0">
          {BEATS.map((beat, i) => (
            <div
              key={beat.title}
              aria-hidden={i !== current}
              className="absolute inset-x-6 top-0"
              style={{ transform: `translateX(${(i - position) * stepWidth}px)`, opacity: clamp(1 - Math.abs(i - story) * 2.2, 0, 1) }}
            >
              <h2 className="text-balance text-[1.75rem] font-semibold leading-[1.1] tracking-tight">{beat.title}</h2>
              <p className="mt-3 max-w-[42ch] text-lg leading-snug">{beat.body}</p>
            </div>
          ))}
        </div>
      </div>

      <p className="sr-only" aria-live="polite">{BEATS[current].title}. {BEATS[current].body}</p>

      <nav aria-label="Lesson steps" className="mx-auto flex w-full max-w-xl items-center justify-between px-6 pb-6">
        <button type="button" onClick={() => step(-1)} disabled={current === 0} className="min-h-12 min-w-20 rounded-lg text-left text-lg font-semibold outline-offset-2 focus-visible:outline-3 disabled:invisible">Back</button>
        <span className="text-lg tabular-nums">{current === 0 ? 'Swipe left' : `${current + 1} of ${BEATS.length}`}</span>
        <button
          type="button"
          onClick={() => (current === LAST ? onYourTurn() : step(1))}
          className="min-h-12 min-w-20 rounded-lg px-4 text-lg font-semibold outline-offset-2 focus-visible:outline-3"
          style={{ backgroundColor: INK, color: GROUND }}
        >
          {current === LAST ? 'Your turn' : 'Next'}
        </button>
      </nav>
    </main>
  );
}
