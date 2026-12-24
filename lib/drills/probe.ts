// The probe lag exercise's question: from the probe reading and the rate of rise, how hot are
// the beans? The rule it teaches: beans ≈ probe + half the rate (the probe lags about 35 s).

import { rateOfRise, type Run } from './sim';

export type Question = { minute: number; probe: number; ror: number; bean: number; options: number[]; multiples: number[]; right: number };

// Each choice is the probe reading plus some multiple of the rate of rise: 0 is the probe itself,
// ½ is the rule (about 35 s ahead), negative is the wrong way, 1 or more is too far ahead. The
// four shown are a run of these, starting at `start`, so the right one can be in any position.
export const MULTIPLES = [-1, -0.5, 0, 0.5, 1, 1.5, 2];
export const STARTS = [0, 1, 2, 3]; // indexes into MULTIPLES; each run of four contains ½

export function question(run: Run, minute: number, start = STARTS[Math.floor(Math.random() * STARTS.length)]): Question {
  const p = run.points[Math.min(run.points.length - 1, Math.round(minute * 60))];
  const probe = Math.round(p.temp), ror = Math.round(rateOfRise(run.points, minute));
  const multiples = MULTIPLES.slice(start, start + 4);
  const options = multiples.map((k) => Math.round(probe + k * ror));
  // The right answer is whichever is nearest the beans (the checks hold it to the ½ choice).
  const right = options.reduce((best, o, i) => (Math.abs(o - p.bean) < Math.abs(options[best] - p.bean) ? i : best), 0);
  return { minute, probe, ror, bean: Math.round(p.bean), options, multiples, right };
}

// What the rule gives, for explaining an answer.
export const ruleAnswer = (q: Question) => Math.round(q.probe + q.ror / 2);
