import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import { clamp } from './chart';

// Swipe feel: these are the values to tune.
const COMMIT_DISTANCE = 0.25; // share of a step you must drag before it advances
const FLICK_SPEED = 0.35;     // px per ms that counts as a flick
const EDGE_RESISTANCE = 0.25; // how far the ends stretch
const SETTLE_MS = 380;        // after letting go
export const STEP_MS = 1000;  // after a button or arrow key

// Drag horizontally through `count` steps. Position is fractional between steps, so the
// screen can follow the finger exactly. Dragging left moves forward.
export function useSwipeSteps(count: number, stepWidth: number) {
  const last = count - 1;
  const [position, setPosition] = useState(0);
  const positionRef = useRef(0);
  const targetRef = useRef(0);
  const frameRef = useRef(0);
  const dragRef = useRef<{ x: number; from: number; step: number; lastX: number; lastT: number; speed: number } | null>(null);

  const moveTo = useCallback((next: number) => {
    positionRef.current = next;
    setPosition(next);
  }, []);

  const settle = useCallback((target: number, duration = STEP_MS) => {
    cancelAnimationFrame(frameRef.current);
    const goal = clamp(target, 0, last);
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
  }, [last, moveTo]);

  const step = useCallback((by: number) => settle(targetRef.current + by), [settle]);

  useEffect(() => () => cancelAnimationFrame(frameRef.current), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === 'ArrowRight') step(1);
      if (e.key === 'ArrowLeft') step(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [step]);

  const handlers = {
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (!e.isPrimary || e.button !== 0) return;
      cancelAnimationFrame(frameRef.current);
      e.currentTarget.setPointerCapture(e.pointerId);
      dragRef.current = { x: e.clientX, from: positionRef.current, step: Math.round(positionRef.current), lastX: e.clientX, lastT: e.timeStamp, speed: 0 };
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const drag = dragRef.current;
      if (!drag || !e.isPrimary) return;
      const dt = e.timeStamp - drag.lastT;
      if (dt > 0) {
        drag.speed = (drag.lastX - e.clientX) / dt;
        drag.lastX = e.clientX;
        drag.lastT = e.timeStamp;
      }
      const raw = drag.from + (drag.x - e.clientX) / stepWidth;
      const inside = clamp(raw, 0, last);
      moveTo(inside + (raw - inside) * EDGE_RESISTANCE);
    },
    onPointerUp: (e: PointerEvent<HTMLElement>) => end(e),
    onPointerCancel: (e: PointerEvent<HTMLElement>) => end(e),
  };

  function end(e: PointerEvent<HTMLElement>) {
    const drag = dragRef.current;
    if (!drag || !e.isPrimary) return;
    dragRef.current = null;
    const p = positionRef.current;
    const travelled = p - drag.step;
    const flicked = e.type === 'pointerup' && e.timeStamp - drag.lastT < 80 && Math.abs(drag.speed) > FLICK_SPEED;
    let target = Math.round(p);
    if (flicked) target = drag.speed > 0 ? Math.floor(p) + 1 : Math.ceil(p) - 1;
    else if (Math.abs(travelled) > COMMIT_DISTANCE && Math.abs(travelled) < 1) target = drag.step + Math.sign(travelled);
    settle(target, SETTLE_MS);
  }

  return { position, step, restart: () => settle(0), handlers, current: Math.round(clamp(position, 0, last)) };
}
