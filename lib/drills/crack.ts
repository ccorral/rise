// When first-crack pops happen, for the Hear first crack drill. Plain numbers, no audio, so
// the drills check can test it.
//
// The calibration logs mark when first crack starts, not how dense it gets or how long it
// lasts, so this shape is tuned by ear, not fitted: a few scattered pops, a rolling peak
// about 40 s in, then a fade that has nearly stopped by about 1:30 to 2:00, which is where
// the Roast levels drill puts City ("as first crack winds down").

export const PEAK_SECOND = 40;
export const LAST_POP_SECOND = 120;

// Pops per second, `second`s after first crack starts, for a batch of `batch` grams.
export function popRate(second: number, batch = 500): number {
  if (second < 0 || second > LAST_POP_SECOND) return 0;
  const scale = (batch / 500) ** 0.7; // more beans, more pops
  let rate: number;
  if (second < 15) rate = 0.5 + (second / 15) * 1;
  else if (second < PEAK_SECOND) rate = 1.5 + ((second - 15) / (PEAK_SECOND - 15)) * 4.5;
  else rate = 6 * Math.exp(-(second - PEAK_SECOND) / 22);
  return rate * scale;
}

// Pop times between `from` and `to` seconds after first crack. The very first pop is at 0,
// so "first crack" and "the first pop you can hear" are the same moment.
export function popTimes(from: number, to: number, batch = 500, random = Math.random): number[] {
  const times: number[] = from <= 0 && to >= 0 ? [0] : [];
  const most = popRate(PEAK_SECOND, batch);
  let t = Math.max(0, from);
  for (;;) {
    t += -Math.log(1 - random()) / most; // candidate pops at the peak rate, thinned below
    if (t > to || t > LAST_POP_SECOND) return times;
    if (random() < popRate(t, batch) / most) times.push(t);
  }
}
