// Minimal Nelder-Mead minimiser; enough for a handful of parameters.
export function nelderMead(f: (x: number[]) => number, start: number[], step = 0.3, iterations = 4000): { x: number[]; value: number } {
  const n = start.length;
  let simplex = [start, ...start.map((_, i) => start.map((v, j) => (i === j ? v + step : v)))].map((x) => ({ x, value: f(x) }));
  const add = (a: number[], b: number[], k: number) => a.map((v, i) => v + k * (b[i] - v));
  for (let it = 0; it < iterations; it++) {
    simplex.sort((a, b) => a.value - b.value);
    const best = simplex[0], worst = simplex[n], second = simplex[n - 1];
    if (Math.abs(worst.value - best.value) < 1e-7 * (1 + Math.abs(best.value))) break;
    const centroid = start.map((_, i) => simplex.slice(0, n).reduce((s, p) => s + p.x[i], 0) / n);
    const reflected = add(centroid, worst.x, -1);
    const r = f(reflected);
    if (r < best.value) {
      const expanded = add(centroid, worst.x, -2);
      const e = f(expanded);
      simplex[n] = e < r ? { x: expanded, value: e } : { x: reflected, value: r };
    } else if (r < second.value) {
      simplex[n] = { x: reflected, value: r };
    } else {
      const contracted = add(centroid, worst.x, r < worst.value ? -0.5 : 0.5);
      const c = f(contracted);
      if (c < Math.min(r, worst.value)) simplex[n] = { x: contracted, value: c };
      else simplex = simplex.map((p, i) => (i === 0 ? p : { x: add(best.x, p.x, 0.5), value: f(add(best.x, p.x, 0.5)) }));
    }
  }
  simplex.sort((a, b) => a.value - b.value);
  return simplex[0];
}
