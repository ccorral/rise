// THROWAWAY PROTOTYPE. These numbers are hand-drawn to test the swipe, not
// produced by the roast engine. "More air slows the roast" is still unproven;
// see docs/ideas/roast-drills.md.

type Keyframes = [minute: number, value: number][];

export const BEATS = [
  { minute: 5, title: 'The beans are heating steadily', body: 'A healthy roast keeps climbing. Watch the line as you move forward.' },
  { minute: 6, title: 'Then the line goes flat', body: 'The beans have almost stopped getting hotter. Roasters call this a stall.' },
  { minute: 7, title: 'Too much air caused it', body: 'The air was turned up here. It carried heat away faster than the roaster could replace it.' },
  { minute: 8, title: 'So turn the air down', body: 'The line doesn’t jump straight back. Heat takes a moment to build again.' },
  { minute: 9, title: 'The roast is climbing again', body: 'The stall cost some time, but the beans are back on the move.' },
];

export const AIR_UP = 5.3;
export const AIR_DOWN = 7.2;
const START = 3;
const END = 9.5;
const STEP = 0.02;

const STEADY_RATE: Keyframes = [[3, 19], [9.5, 12]];
const STALLED_RATE: Keyframes = [[3, 19], [5.3, 16.5], [5.85, 2], [7.3, 1], [8.3, 14], [9.5, 12]];
const AIR: Keyframes = [[3, 30], [5.3, 30], [5.45, 85], [7.2, 85], [7.5, 35], [9.5, 35]];

function at(frames: Keyframes, minute: number): number {
  if (minute <= frames[0][0]) return frames[0][1];
  for (let i = 1; i < frames.length; i++) {
    const [m1, v1] = frames[i];
    if (minute <= m1) {
      const [m0, v0] = frames[i - 1];
      return v0 + ((v1 - v0) * (minute - m0)) / (m1 - m0);
    }
  }
  return frames[frames.length - 1][1];
}

// Integrating the rate keeps the temperature line and "° per minute" consistent.
function integrate(rate: Keyframes): number[] {
  const temps = [280];
  for (let m = START; m < END; m += STEP) temps.push(temps[temps.length - 1] + at(rate, m) * STEP);
  return temps;
}

const ACTUAL = integrate(STALLED_RATE);
const EXPECTED = integrate(STEADY_RATE);

function sample(series: number[], minute: number): number {
  const x = Math.min(series.length - 1, Math.max(0, (minute - START) / STEP));
  const i = Math.floor(x);
  const next = series[Math.min(series.length - 1, i + 1)];
  return series[i] + (next - series[i]) * (x - i);
}

export const tempAt = (minute: number) => sample(ACTUAL, minute);
export const expectedAt = (minute: number) => sample(EXPECTED, minute);
export const rateAt = (minute: number) => at(STALLED_RATE, minute);
export const airAt = (minute: number) => at(AIR, minute);

export function linePath(
  temp: (m: number) => number, from: number, to: number,
  x: (m: number) => number, y: (t: number) => number,
): string {
  const points: string[] = [];
  for (let m = Math.max(START, from); m < to; m += 0.05) points.push(`${x(m).toFixed(1)},${y(temp(m)).toFixed(1)}`);
  points.push(`${x(to).toFixed(1)},${y(temp(to)).toFixed(1)}`);
  return `M${points.join('L')}`;
}

// Bean color by temperature. All stops are light enough for dark ink.
const COLORS: [number, [number, number, number]][] = [
  [295, [168, 186, 124]],
  [318, [222, 196, 98]],
  [332, [221, 170, 84]],
  [352, [199, 137, 76]],
];

export function beanColor(temp: number): string {
  let i = 1;
  while (i < COLORS.length - 1 && temp > COLORS[i][0]) i++;
  const [t0, a] = COLORS[i - 1];
  const [t1, b] = COLORS[i];
  const k = Math.min(1, Math.max(0, (temp - t0) / (t1 - t0)));
  return `rgb(${a.map((v, c) => Math.round(v + (b[c] - v) * k)).join(' ')})`;
}
