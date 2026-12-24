// Two real roasts from the calibration logs, for the Airflow drill (see
// scripts/calibration/extract_air_logs.py). Unlike the other drills, these aren't simulated.
import logs from './air-logs.json';
import type { Run, RoastPoint } from './sim';

export type AirLog = {
  id: string;
  batch: number;
  events: { dryEnd: number; firstCrack: number; drop: number }; // minutes
  probe: [number, number][]; // [minute, °F]
  air: [number, number][];   // [minute, %], each a step that holds until the next
  power: [number, number][]; // [minute, %], the same
};

export const AIR_LOGS = logs as { lesson: AirLog; quiz: AirLog };

// A setting that steps: its value at a minute.
export const stepAt = (steps: [number, number][], minute: number) => {
  let value = steps[0][1];
  for (const [m, v] of steps) if (m <= minute) value = v;
  return value;
};

export const probeAt = (log: AirLog, minute: number) => {
  let best = log.probe[0];
  for (const p of log.probe) if (Math.abs(p[0] - minute) < Math.abs(best[0] - minute)) best = p;
  return best[1];
};

// The logged roast as a Run, so the lesson can draw it like a simulated one. The log has only the
// probe, so the beans' line is the probe's.
export function logRun(log: AirLog): Run {
  const points: RoastPoint[] = log.probe.map(([minute, temp]) => ({ minute, temp, bean: temp }));
  const turning = points.reduce((low, p) => (p.temp < low.temp ? p : low), points[0]);
  return { points, crack: log.events.firstCrack, turning };
}
