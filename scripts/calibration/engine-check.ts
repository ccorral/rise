// Run the app's roast engine headlessly for every bean at the app's starting settings,
// and check the roast reaches dry end and first crack when real roasts do.
//
//   npm run calibrate:check   (runs this after the model checks)

import { RoastEngine } from '@/lib/physics/engine';
import { BEAN_PROFILES } from '@/lib/beans/profiles';
import { DEFAULT_CONTROLS, DEFAULT_PREHEAT } from '@/lib/physics/defaults';

// Windows from the calibration logs: the middle of the spread, widened a little.
const DRY_END = [3, 6.5];       // minutes; logs median ≈ 4.4
const FIRST_CRACK = [7, 11];    // minutes; logs median ≈ 8.8, range 4.9-12.3

const mmss = (s: number | null) => {
  if (s === null) return 'never';
  const total = Math.round(s);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
};
let failed = false;

console.log(`starting settings: heat ${DEFAULT_CONTROLS.heat}%, air ${DEFAULT_CONTROLS.airflow}%, drum ${DEFAULT_CONTROLS.drum}%, preheat ${DEFAULT_PREHEAT}°F`);
for (const bean of BEAN_PROFILES) {
  const engine = new RoastEngine(bean, DEFAULT_PREHEAT, DEFAULT_CONTROLS);
  engine.simulate(15 * 60);
  const s = engine.getState();
  const ok = (t: number | null, [lo, hi]: number[]) => t !== null && t >= lo * 60 && t <= hi * 60;
  const pass = ok(s.dryEndTime, DRY_END) && ok(s.firstCrackTime, FIRST_CRACK);
  failed ||= !pass;
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${bean.name.padEnd(36)} dry end ${mmss(s.dryEndTime).padStart(5)}  first crack ${mmss(s.firstCrackTime).padStart(5)} at ${Math.round(s.firstCrackTemp ?? 0)}°F  (profile says ${bean.roastMetrics.firstCrack.time.mean} min)`);
}
if (failed) process.exit(1);
