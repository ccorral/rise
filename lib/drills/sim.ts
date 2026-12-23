// Roasts for the drills, computed with the calibrated model (lib/physics/model.ts,
// fitted to real roast logs in scripts/calibration).
//
// Well supported by the logs: batch size, drum temperature at charge, and how far the
// temperature climbs after first crack (within about 3°F).
// Less certain: heat changes. The logs rarely change the burner and never run it much
// below 75%, so lessons about heat stay modest, and very low heat can stall the model
// short of first crack.

import { chargeState, stepModel, type ModelState } from '@/lib/physics/model';
import calibrated from '@/lib/physics/calibrated-params.json';
export type Point = { minute: number; temp: number };

export const CRACK_TEMP = 388; // °F, typical bean-probe reading at first crack
export const DRY_END_TEMP = 338; // °F, median probe reading when the logs mark drying done (beans turn yellow)
export const AIR = 0.3;        // air stays at the logs' usual setting in this drill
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

// The landmarks of a roast, and the phases between them.
export type Landmark = 'charge' | 'turning' | 'rorPeak' | 'dryEnd' | 'crack' | 'drop';
export type Phase = 'drying' | 'browning' | 'development';
export type Landmarks = Record<Landmark, RoastPoint>;

export function landmarks(run: Run): Landmarks {
  const { points, turning } = run;
  const dryEnd = points.find((p) => p.minute > turning.minute && p.temp >= DRY_END_TEMP) ?? points[points.length - 1];
  const crack = run.crack === null ? points[points.length - 1] : points[Math.min(points.length - 1, Math.round(run.crack * 60))];
  // Where the rate of rise peaks, between the turning point and the end of drying.
  let rorPeak = turning, best = -Infinity;
  for (const p of points) {
    if (p.minute <= turning.minute + 0.25 || p.minute > dryEnd.minute) continue;
    const r = rateOfRise(points, p.minute);
    if (r > best) { best = r; rorPeak = p; }
  }
  return { charge: points[0], turning, rorPeak, dryEnd, crack, drop: points[points.length - 1] };
}

export function phaseAt(marks: Landmarks, minute: number): Phase {
  if (minute < marks.dryEnd.minute) return 'drying';
  if (minute < marks.crack.minute) return 'browning';
  return 'development';
}

// Rate of rise: °F gained per minute over the last `window` minutes, the way roasting software
// shows it. Works on any curve, evenly spaced or not.
export const ROR_WINDOW = 0.5;
export function rateOfRise(points: Point[], minute: number, window = ROR_WINDOW): number {
  const at = (m: number) => {
    let lo = 0, hi = points.length - 1;
    if (m <= points[0].minute) return points[0].temp;
    if (m >= points[hi].minute) return points[hi].temp;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (points[mid].minute <= m) lo = mid; else hi = mid;
    }
    const a = points[lo], b = points[hi];
    return a.temp + ((m - a.minute) / (b.minute - a.minute || 1)) * (b.temp - a.temp);
  };
  return (at(minute) - at(Math.max(points[0].minute, minute - window))) / window;
}

// The rate of rise along a curve from the turning point on, every five seconds, for drawing.
export function rorCurve(points: Point[], from: number, to: number): Point[] {
  const out: Point[] = [];
  for (let m = from; m <= to; m += 1 / 12) out.push({ minute: m, temp: Math.max(0, rateOfRise(points, m)) });
  if (to > from) out.push({ minute: to, temp: Math.max(0, rateOfRise(points, to)) });
  return out;
}
