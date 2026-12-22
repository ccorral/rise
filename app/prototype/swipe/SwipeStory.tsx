'use client';

import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import { BEAN_X, Bean, INK, Mark, clamp, clock, stepWidthFor, tempScale, useChartSize } from './chart';
import {
  AIR_DOWN, AIR_UP, BEATS, airAt, beanColor, expectedAt, linePath, rateAt, tempAt,
} from './story';

// Swipe feel: these are the values to tune.
const COMMIT_DISTANCE = 0.25; // share of a step you must drag before it advances
const FLICK_SPEED = 0.35;     // px per ms that counts as a flick
const EDGE_RESISTANCE = 0.25; // how far the ends stretch
const SETTLE_MS = 380;        // after letting go
const STEP_MS = 1000;         // after a button or arrow key

const LAST = BEATS.length - 1;

export function SwipeStory({ onYourTurn }: { onYourTurn: () => void }) {
  // One step equals one roast minute. Fractions are positions between steps.
  const [position, setPosition] = useState(0);
  const [chartRef, size] = useChartSize();
  const positionRef = useRef(0);
  const targetRef = useRef(0);
  const frameRef = useRef(0);
  const dragRef = useRef<{ x: number; from: number; step: number; lastX: number; lastT: number; speed: number } | null>(null);

  const stepWidth = stepWidthFor(size.width);

  const moveTo = useCallback((next: number) => {
    positionRef.current = next;
    setPosition(next);
  }, []);

  const settle = useCallback((target: number, duration: number) => {
    cancelAnimationFrame(frameRef.current);
    const goal = clamp(target, 0, LAST);
    targetRef.current = goal;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return moveTo(goal);
    const from = positionRef.current;
    const began = performance.now();
    const tick = (now: number) => {
      const t = clamp((now - began) / duration, 0, 1);
      moveTo(from + (goal - from) * (1 - (1 - t) ** 3));
      if (t < 1) frameRef.current = requestAnimationFrame(tick);
    };
    frameRef.current = requestAnimationFrame(tick);
  }, [moveTo]);

  useEffect(() => () => cancelAnimationFrame(frameRef.current), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === 'ArrowRight') settle(targetRef.current + 1, STEP_MS);
      if (e.key === 'ArrowLeft') settle(targetRef.current - 1, STEP_MS);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [settle]);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!e.isPrimary || e.button !== 0) return;
    cancelAnimationFrame(frameRef.current);
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      x: e.clientX, from: positionRef.current, step: Math.round(positionRef.current),
      lastX: e.clientX, lastT: e.timeStamp, speed: 0,
    };
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || !e.isPrimary) return;
    const dt = e.timeStamp - drag.lastT;
    if (dt > 0) {
      drag.speed = (drag.lastX - e.clientX) / dt;
      drag.lastX = e.clientX;
      drag.lastT = e.timeStamp;
    }
    const raw = drag.from + (drag.x - e.clientX) / stepWidth;
    const inside = clamp(raw, 0, LAST);
    moveTo(inside + (raw - inside) * EDGE_RESISTANCE);
  };

  const onPointerEnd = (e: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || !e.isPrimary) return;
    dragRef.current = null;
    const travelled = positionRef.current - drag.step;
    const flicked = e.type === 'pointerup' && e.timeStamp - drag.lastT < 80 && Math.abs(drag.speed) > FLICK_SPEED;
    let target = Math.round(positionRef.current);
    if (flicked) target = drag.speed > 0 ? Math.floor(positionRef.current) + 1 : Math.ceil(positionRef.current) - 1;
    else if (Math.abs(travelled) > COMMIT_DISTANCE && Math.abs(travelled) < 1) target = drag.step + Math.sign(travelled);
    settle(target, SETTLE_MS);
  };

  const story = clamp(position, 0, LAST);
  const minute = BEATS[0].minute + story;
  const viewMinute = BEATS[0].minute + position; // includes the stretch at each end
  const current = Math.round(story);
  const temp = tempAt(minute);
  const gap = expectedAt(minute) - temp;
  const air = airAt(minute);
  const color = beanColor(temp);

  const { width, height } = size;
  const x = (m: number) => width * BEAN_X + (m - viewMinute) * stepWidth;
  const y = tempScale(height);
  const left = viewMinute - (width * BEAN_X) / stepWidth - 0.1;
  const marks = [
    { minute: AIR_UP, label: 'Air up', opacity: clamp((story - 1.4) * 3, 0, 1) },
    { minute: AIR_DOWN, label: 'Air down', opacity: clamp((minute - AIR_DOWN) * 5, 0, 1) },
  ];

  return (
    <main className="flex h-dvh min-h-[560px] flex-col overflow-hidden" style={{ backgroundColor: color, color: INK }}>
      <h1 className="sr-only">How to spot and fix a stalled roast</h1>
      <div
        className="flex w-full flex-1 cursor-grab touch-pan-y select-none flex-col active:cursor-grabbing"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
      >
        <div className="mx-auto flex w-full max-w-xl items-start justify-between px-6 pt-6 tabular-nums">
          <div>
            <div className="text-6xl font-semibold leading-none tracking-tight">{Math.round(temp)}°F</div>
            <div className="mt-2 text-lg">rising {Math.round(rateAt(minute))}° a minute</div>
          </div>
          <div className="text-right text-lg leading-tight">{clock(minute)}<br />into the roast</div>
        </div>

        <div ref={chartRef} className="relative min-h-0 flex-1 overflow-hidden">
          <svg width={width} height={height} className="absolute inset-0" aria-hidden="true">
            {gap > 0.5 && (
              <path d={linePath(expectedAt, Math.max(left, AIR_UP), minute, x, y)} fill="none" stroke={INK} strokeWidth={2.5} strokeDasharray="2 8" strokeLinecap="round" />
            )}
            <text x={x(minute)} y={y(expectedAt(minute)) - 14} textAnchor="middle" fontSize={15} fill={INK} opacity={clamp((gap - 7) / 4, 0, 1)}>
              where it was heading
            </text>
            <path d={linePath(tempAt, left, minute, x, y)} fill="none" stroke={INK} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" />
            {marks.map((mark) => (
              <Mark key={mark.label} x={x(mark.minute)} y={y(tempAt(mark.minute))} label={mark.label} color={color} opacity={mark.opacity} />
            ))}
            <Bean x={x(minute)} y={y(temp)} color={color} />
          </svg>
        </div>

        <div className="mx-auto flex w-full max-w-xl items-center gap-4 px-6 text-lg">
          <span className="font-semibold">Air</span>
          <div className="relative h-3 flex-1 rounded-full" style={{ backgroundColor: 'rgb(35 28 16 / 0.2)' }}>
            <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${air}%`, backgroundColor: INK }} />
          </div>
          <span className="w-11 text-right tabular-nums">{Math.round(air)}%</span>
        </div>

        <div className="relative mx-auto mt-6 h-40 w-full max-w-xl shrink-0">
          {BEATS.map((beat, i) => (
            <div
              key={beat.minute}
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

      <nav aria-label="Story steps" className="mx-auto flex w-full max-w-xl items-center justify-between px-6 pb-6">
        <button
          type="button"
          onClick={() => settle(targetRef.current - 1, STEP_MS)}
          disabled={current === 0}
          className="min-h-12 min-w-20 rounded-lg text-left text-lg font-semibold outline-offset-2 focus-visible:outline-3 disabled:invisible"
        >
          Back
        </button>
        <span className="text-lg tabular-nums">{current === 0 ? 'Swipe left' : `${current + 1} of ${BEATS.length}`}</span>
        <button
          type="button"
          onClick={() => (current === LAST ? onYourTurn() : settle(targetRef.current + 1, STEP_MS))}
          className="min-h-12 min-w-20 rounded-lg px-4 text-lg font-semibold outline-offset-2 focus-visible:outline-3"
          style={{ backgroundColor: INK, color }}
        >
          {current === LAST ? 'Your turn' : 'Next'}
        </button>
      </nav>
    </main>
  );
}
