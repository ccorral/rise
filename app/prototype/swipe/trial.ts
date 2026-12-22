// THROWAWAY PROTOTYPE. A hand-tuned toy model, not the roast engine: the rate
// of rise chases a target that high air pulls down. Unvalidated, like the lesson.

import type { Point } from './chart';

export type Conditions = { startMinute: number; startAir: number };
export type Sample = Point & { rate: number; air: number };

export const END_MINUTE = 9.5;
export const CALM_AIR = 30;
const START_TEMP = 322;
const START_RATE = 13;

// The rate a healthy roast would settle to at this minute.
const baseRate = (minute: number) => 16.5 - (minute - 5.3) * 1.07;

export function targetRate(minute: number, air: number): number {
  return baseRate(minute) - 0.34 * Math.max(0, air - 40);
}

export function start(c: Conditions): Sample {
  return { minute: c.startMinute, temp: START_TEMP, rate: START_RATE, air: c.startAir };
}

export function step(s: Sample, air: number, dtMinutes: number): Sample {
  const target = targetRate(s.minute, air);
  const lag = target > s.rate ? 0.7 : 0.45; // heat builds back slower than it drains
  const rate = s.rate + (target - s.rate) * Math.min(1, dtMinutes / lag);
  return { minute: s.minute + dtMinutes, temp: s.temp + rate * dtMinutes, rate, air };
}

// The same start with the air already back at a sensible level: the "where it should be" line.
export function idealRun(c: Conditions): Point[] {
  const points: Point[] = [];
  let s = start(c);
  while (s.minute < END_MINUTE) {
    points.push({ minute: s.minute, temp: s.temp });
    s = step(s, CALM_AIR, 0.02);
  }
  points.push({ minute: s.minute, temp: s.temp });
  return points;
}

// The minute and a half before you take over, so the screen doesn't start blank.
export function leadIn(c: Conditions): Point[] {
  const points: Point[] = [];
  for (let d = 1.6; d > 0; d -= 0.05) {
    points.push({ minute: c.startMinute - d, temp: START_TEMP - (START_RATE * d + 1.25 * d * d) });
  }
  return points;
}

// How far behind the ideal roast you finished, in minutes.
export function timeLost(ideal: Point[], finalTemp: number): number {
  const caughtUp = ideal.find((p) => p.temp >= finalTemp);
  return caughtUp ? END_MINUTE - caughtUp.minute : 0;
}

// When you first brought the air down to a level the roast can recover from.
export function reactionMinute(samples: Sample[]): number | null {
  return samples.find((s) => s.air <= 50)?.minute ?? null;
}
