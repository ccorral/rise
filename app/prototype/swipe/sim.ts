// Roasts for the "Running late" drill, computed with the calibrated model
// (lib/physics/model.ts, fitted to real roast logs in scripts/calibration).
//
// Well supported by the logs: batch size and drum temperature at charge.
// Less certain: how much heat changes help. The logs rarely change the burner, so the
// "early heat beats late heat" lesson leans on a weakly measured sensitivity.

import { chargeState, stepModel, type ModelState } from '@/lib/physics/model';
import calibrated from '@/lib/physics/calibrated-params.json';
import type { Point } from './chart';

export const CRACK_TEMP = 388; // °F, typical bean-probe reading at first crack
export const AIR = 0.3;        // air stays at the logs' usual setting in this drill
export const TARGET = { from: 8.5, to: 9.5 }; // minutes, the first-crack window to hit
const PARAMS = calibrated.params;
const LAST_MINUTE = 13;

export type RoastPoint = Point & { bean: number }; // temp = probe reading, bean = actual beans
export type Setup = { batch: number; preheat: number; heat: (minute: number) => number };
export type Run = { points: RoastPoint[]; crack: number | null; turning: RoastPoint };

export function charge(batch: number, preheat: number): ModelState {
  return chargeState(preheat, batch);
}

export function advance(s: ModelState, heat: number, seconds: number): ModelState {
  return stepModel(s, { power: heat, air: AIR }, PARAMS, seconds);
}

// Crack once the reading climbs back up to crack temperature (it starts hot at charge).
export function isCrack(points: RoastPoint[], temp: number): boolean {
  const lowest = points.reduce((low, p) => Math.min(low, p.temp), Infinity);
  return lowest < CRACK_TEMP - 60 && temp >= CRACK_TEMP;
}

// Simulate a roast second by second, stopping a little after first crack.
export function simulate(setup: Setup, afterCrack = 0.25): Run {
  let s = charge(setup.batch, setup.preheat);
  const points: RoastPoint[] = [];
  let crack: number | null = null;
  for (let second = 0; second <= LAST_MINUTE * 60; second++) {
    const minute = second / 60;
    points.push({ minute, temp: s.probe, bean: s.bean });
    if (crack === null && isCrack(points, s.probe)) crack = minute;
    if (crack !== null && minute >= crack + afterCrack) break;
    s = advance(s, setup.heat(minute), 1);
  }
  const turning = points.reduce((low, p) => (p.temp < low.temp ? p : low), points[0]);
  return { points, crack, turning };
}

// The drum temperature at charge that makes this batch crack at the target, at steady heat.
export function preheatFor(batch: number, heat: number, crackMinute: number): number {
  let low = 330, high = 480;
  for (let i = 0; i < 30; i++) {
    const mid = (low + high) / 2;
    const crack = simulate({ batch, preheat: mid, heat: () => heat }).crack ?? Infinity;
    if (crack > crackMinute) low = mid; else high = mid;
  }
  return (low + high) / 2;
}

const clampUnit = (v: number) => Math.min(1, Math.max(0, v));

// Temperature on a path at a given minute.
export function tempAt(points: Point[], minute: number): number {
  const i = Math.min(points.length - 1, Math.max(0, Math.round(minute * 60)));
  return points[i].temp;
}

// How far ahead (+) or behind (−) of a reference path you are, in minutes, once past the dip.
export function paceVersus(reference: Point[], minute: number, temp: number): number | null {
  const turn = reference.reduce((low, p, i) => (p.temp < reference[low].temp ? i : low), 0);
  if (minute * 60 < turn + 30) return null;
  // Find when the reference reached your temperature: later than now means you're ahead.
  // Interpolate between its one-second points, or the answer jumps between neighbours.
  for (let i = turn + 1; i < reference.length; i++) {
    const a = reference[i - 1], b = reference[i];
    if (b.temp >= temp) {
      const k = b.temp === a.temp ? 0 : (temp - a.temp) / (b.temp - a.temp);
      return a.minute + clampUnit(k) * (b.minute - a.minute) - minute;
    }
  }
  return null; // hotter than the reference ever gets: no fair comparison
}
