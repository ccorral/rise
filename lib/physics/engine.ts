import { browningRate } from '@/lib/color/browning';
import { chargeState, stepModel, type ModelParams, type ModelState } from './model';
import calibrated from './calibrated-params.json';
import type { SimState, Controls, CurvePoint, RoastPhase } from './types';
import type { BeanProfile } from '@/lib/beans/profiles';

const TICK_MS = 100;         // physics tick (ms)
const DISPLAY_INTERVAL = 10; // push display state every N ticks (1s)
const ROR_WINDOW = 30;       // seconds for rolling RoR

// Heat and air drive a model fitted to real roast logs (scripts/calibration). Drum speed
// does not change heating here: the logs barely vary it. It only affects evenness.
const PARAMS: ModelParams = calibrated.params;

// Median bean-probe reading at the dry-end marks in the calibration logs.
const DRY_END_TEMP = 338;

export class RoastEngine {
  private state: SimState;
  private model: ModelState;
  private bean: BeanProfile;
  private tickCount = 0;
  private tempHistory: { time: number; beanTemp: number }[] = [];
  private intervalId: ReturnType<typeof setInterval> | null = null;
  private paused = false;

  // callbacks
  onTick: ((state: SimState) => void) | null = null;
  onEvent: ((event: 'dryEnd' | 'firstCrack', time: number, temp: number) => void) | null = null;
  onDropped: ((state: SimState) => void) | null = null;
  onCurvePoint: ((point: CurvePoint) => void) | null = null;

  constructor(bean: BeanProfile, preheatTemp: number, initialControls: Controls) {
    this.bean = bean;
    this.model = chargeState(preheatTemp, undefined, preheatTemp, bean.characteristics.moisture);
    this.state = {
      time: 0,
      beanTemp: this.model.probe,
      drumTemp: this.model.source,
      inletTemp: this.model.source,
      ror: 0,
      moisture: bean.characteristics.moisture,
      browningIndex: 0,
      colorVariance: 0,
      phase: 'drying',
      dryEndTime: null,
      dryEndTemp: null,
      firstCrackTime: null,
      firstCrackTemp: null,
      controls: { ...initialControls },
    };
  }

  setControls(controls: Controls) {
    this.state.controls = { ...controls };
  }

  drop() {
    this.stop();
    this.state.phase = 'dropped';
    this.onDropped?.(this.state);
  }

  pause() { this.paused = true; }
  resume() { this.paused = false; }

  start() {
    this.intervalId = setInterval(() => this.tick(), TICK_MS);
  }

  stop() {
    if (this.intervalId !== null) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  // Run the roast forward instantly, without the timer: for checks, replays and rewinds.
  simulate(seconds: number) {
    const ticks = Math.round((seconds * 1000) / TICK_MS);
    for (let i = 0; i < ticks && this.state.phase !== 'dropped'; i++) this.tick();
  }

  private tick() {
    if (this.paused || this.state.phase === 'dropped') return;

    const dt = TICK_MS / 1000;
    const { controls } = this.state;

    this.model = stepModel(this.model, { power: controls.heat / 100, air: controls.airflow / 100 }, PARAMS, dt);
    this.state.drumTemp = this.model.source;
    this.state.inletTemp = this.model.source;
    this.state.beanTemp = this.model.probe; // what a roaster's bean probe shows
    this.state.moisture = this.model.moisture * this.bean.characteristics.moisture;

    // --- browning index ---
    this.state.browningIndex += browningRate(this.state.beanTemp) * dt;

    // --- color variance (unevenness) ---
    const varianceRate = Math.max(0, (50 - controls.drum) / 50) * 0.002;
    const varianceReduction = Math.max(0, (controls.drum - 50) / 50) * 0.0005;
    this.state.colorVariance = Math.min(1, Math.max(0,
      this.state.colorVariance + (varianceRate - varianceReduction) * dt
    ));

    // --- RoR (rolling 30s window) ---
    this.state.time += dt;
    this.tempHistory.push({ time: this.state.time, beanTemp: this.state.beanTemp });
    const cutoff = this.state.time - ROR_WINDOW;
    while (this.tempHistory.length > 1 && this.tempHistory[0].time < cutoff) {
      this.tempHistory.shift();
    }
    if (this.tempHistory.length >= 2) {
      const oldest = this.tempHistory[0];
      const newest = this.tempHistory[this.tempHistory.length - 1];
      const elapsed = newest.time - oldest.time;
      this.state.ror = elapsed > 0 ? ((newest.beanTemp - oldest.beanTemp) / elapsed) * 60 : 0;
    }

    // --- phase transitions ---
    this.updatePhase();

    // --- display / callback ---
    this.tickCount++;
    if (this.tickCount % DISPLAY_INTERVAL === 0) {
      this.onTick?.({ ...this.state });
      this.onCurvePoint?.({
        time: this.state.time,
        beanTemp: this.state.beanTemp,
        ror: this.state.ror,
        browningIndex: this.state.browningIndex,
      });
    }
  }

  private updatePhase() {
    const s = this.state;

    if (s.phase === 'drying' && s.time > 60 && s.beanTemp >= DRY_END_TEMP && s.dryEndTime === null) {
      s.dryEndTime = s.time;
      s.dryEndTemp = s.beanTemp;
      s.phase = 'development';
      this.onEvent?.('dryEnd', s.time, s.beanTemp);
    }

    if ((s.phase === 'development') && s.firstCrackTime === null) {
      const bean = this.bean;
      const fc1cTempMean = bean.roastMetrics.firstCrack.temp.mean;
      if (s.beanTemp >= fc1cTempMean - 2 && s.ror > 0) {
        s.firstCrackTime = s.time;
        s.firstCrackTemp = s.beanTemp;
        s.phase = 'post1c';
        this.onEvent?.('firstCrack', s.time, s.beanTemp);
      }
    }
  }

  getPhase(): RoastPhase { return this.state.phase; }
  getState(): SimState { return { ...this.state }; }
}
