import { readFileSync } from 'node:fs';
import { chargeState, stepModel, type ModelParams } from '../../lib/physics/model';

export interface Roast {
  id: string;
  batchGrams: number;
  events: { dryEnd: number | null; firstCrack: number; drop: number };
  samples: [t: number, bt: number, et: number][];
  controls: [t: number, air: number, power: number, drum: number][];
}

export function loadRoasts(): Roast[] {
  const file = new URL('../../data/calibration/stratto-roasts.json', import.meta.url);
  return JSON.parse(readFileSync(file, 'utf8')).roasts;
}

// Hold out every fifth roast (by sorted id) so the fit is judged on roasts it never saw.
export function split(roasts: Roast[]) {
  return {
    train: roasts.filter((_, i) => i % 5 !== 2),
    test: roasts.filter((_, i) => i % 5 === 2),
  };
}

const DT = 1;

// Replay a roast's logged controls through the model. Returns the probe reading each second.
// It runs on past the drop with the last settings, so a crack the model reaches late still counts.
export function replay(r: Roast, p: ModelParams, extraSeconds = 240): number[] {
  const [, bt0, et0] = r.samples[0];
  let s = chargeState(et0, r.batchGrams, bt0);
  let k = 0;
  const out: number[] = [];
  const end = r.samples[r.samples.length - 1][0] + extraSeconds;
  for (let t = 0; t <= end; t += DT) {
    while (k + 1 < r.controls.length && r.controls[k + 1][0] <= t) k++;
    const [, air, power] = r.controls[k];
    out.push(s.probe);
    s = stepModel(s, { power: power / 100, air: air / 100 }, p, DT);
  }
  return out;
}

export function rmse(r: Roast, sim: number[]): number {
  let sum = 0;
  for (const [t, bt] of r.samples) sum += (sim[Math.min(sim.length - 1, Math.round(t / DT))] - bt) ** 2;
  return Math.sqrt(sum / r.samples.length);
}

export function btAt(r: Roast, t: number): number {
  return r.samples.reduce((best, s) => (Math.abs(s[0] - t) < Math.abs(best[0] - t) ? s : best))[1];
}

// When the simulated probe first reaches the temperature the roaster logged at first crack.
export function simulatedCrack(r: Roast, sim: number[]): number | null {
  const target = btAt(r, r.events.firstCrack);
  const tp = sim.indexOf(Math.min(...sim.slice(0, 180)));
  for (let i = tp; i < sim.length; i++) if (sim[i] >= target) return i * DT;
  return null;
}
