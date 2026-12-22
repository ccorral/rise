// A small lumped model of a drum roaster, with parameters fitted to real roast logs
// (see scripts/calibration). Units: °F, seconds, controls as 0-1 fractions.
//
//   heat source  the drum and hot air, which the burner drives and the beans pull down
//   bean         the bean mass, heated by the source
//   moisture     water still in the beans; evaporating it soaks up heat early in the roast
//   probe        what a bean-temperature probe reads: it lags the beans, which is why
//                the reading dips after charge (the "turning point")

export interface ModelParams {
  sourceBase: number;   // °F the heat source settles to at zero power and air
  sourcePower: number;  // °F added at full power
  sourceAir: number;    // °F removed at full air (negative would mean air adds heat)
  sourceTau: number;    // s for the heat source to respond to the controls
  sourceLoad: number;   // 1/s, how strongly the beans pull the heat source down
  beanRate: number;     // 1/s, heat transfer from source to beans
  beanAir: number;      // extra transfer at full air, as a fraction of beanRate
  probeTau: number;     // s of probe lag
  batchExp: number;     // how strongly batch size slows heating (0 = not at all)
  dryRate: number;      // 1/s per 100°F above boiling, how fast water leaves the beans
  dryHeat: number;      // °F of bean heating spent per unit of water evaporated
}

export interface ModelState {
  source: number; // °F
  bean: number;   // °F
  probe: number;  // °F
  moisture: number; // share of the starting water left, 1 → 0
  batchGrams: number; // fixed at charge
}

export interface ModelControls {
  power: number; // 0-1
  air: number;   // 0-1
}

export const GREEN_BEAN_TEMP = 75;
export const REFERENCE_BATCH = 500; // grams; parameters are expressed for this batch size
export const REFERENCE_MOISTURE = 12; // % water in the calibration beans

// At charge the drum and the probe are at the preheat temperature; the beans are at room temperature.
export function chargeState(preheat: number, batchGrams = REFERENCE_BATCH, probe = preheat, moisturePct = REFERENCE_MOISTURE): ModelState {
  return { source: preheat, bean: GREEN_BEAN_TEMP, probe, moisture: moisturePct / REFERENCE_MOISTURE, batchGrams };
}

export function stepModel(s: ModelState, c: ModelControls, p: ModelParams, dt: number): ModelState {
  const target = p.sourceBase + p.sourcePower * c.power - p.sourceAir * c.air;
  const batch = s.batchGrams / REFERENCE_BATCH;
  // More beans draw more heat from the drum, and take longer to heat up.
  const dSource = (target - s.source) / p.sourceTau - p.sourceLoad * batch * (s.source - s.bean);
  const drying = p.dryRate * s.moisture * Math.max(0, s.bean - 212) / 100;
  const dBean = p.beanRate * batch ** -p.batchExp * (1 + p.beanAir * c.air) * (s.source - s.bean) - p.dryHeat * drying;
  const dProbe = (s.bean - s.probe) / p.probeTau;
  return {
    source: s.source + dSource * dt,
    bean: s.bean + dBean * dt,
    probe: s.probe + dProbe * dt,
    moisture: Math.max(0, s.moisture - drying * dt),
    batchGrams: s.batchGrams,
  };
}
