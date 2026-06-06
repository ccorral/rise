import { browningRate } from '@/lib/color/browning';
import type { SimState, Controls, CurvePoint, RoastPhase } from './types';
import type { BeanProfile } from '@/lib/beans/profiles';

const TICK_MS = 100;         // physics tick (ms)
const DISPLAY_INTERVAL = 10; // push display state every N ticks (1s)
const ROR_WINDOW = 30;       // seconds for rolling RoR

// Heat lag: drum temp smooths toward target with time constant
const DRUM_LAG_HEAT = 0.015;
const DRUM_LAG_AIRFLOW = 0.04;

export class RoastEngine {
  private state: SimState;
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
    this.state = {
      time: 0,
      beanTemp: preheatTemp * 0.65, // beans start cooler than drum at charge
      drumTemp: preheatTemp,
      inletTemp: preheatTemp * 0.8,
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

  private tick() {
    if (this.paused || this.state.phase === 'dropped') return;

    const dt = TICK_MS / 1000;
    const { controls } = this.state;
    const hc = this.bean.characteristics.heatCapacity;

    // --- drum temperature ---
    // heat power drives drum toward a target temp
    const targetDrumTemp = 200 + controls.heat * 2.5; // 200-450°F range
    const lagRate = DRUM_LAG_HEAT - (controls.airflow / 100) * 0.005;
    this.state.drumTemp += (targetDrumTemp - this.state.drumTemp) * lagRate;

    // inlet air temp driven by airflow + heat
    const targetInletTemp = 100 + controls.heat * 1.5 + controls.airflow * 0.5;
    this.state.inletTemp += (targetInletTemp - this.state.inletTemp) * DRUM_LAG_AIRFLOW;

    // --- bean temperature ---
    const drumFactor = (controls.drum / 100) * 0.8 + 0.2; // drum speed 0-100% → conduction factor 0.2-1.0
    const airFactor = controls.airflow / 100;

    const hcEffective = hc * (1 + (this.state.moisture / 100) * 0.3); // moisture increases heat capacity

    const conduction = ((this.state.drumTemp - this.state.beanTemp) * drumFactor * 0.018) / (hcEffective / 1200);
    const convection = ((this.state.inletTemp - this.state.beanTemp) * airFactor * 0.012) / (hcEffective / 1200);
    const evaporative = this.state.moisture > 1 ? (this.state.moisture / 100) * 0.8 : 0;

    const dBeanTemp = (conduction + convection - evaporative) * dt;
    this.state.beanTemp = Math.max(70, this.state.beanTemp + dBeanTemp);

    // --- moisture loss ---
    if (this.state.moisture > 0) {
      const moistureLossRate = Math.max(0, (this.state.beanTemp - 200) / 1000) * (1 + airFactor * 0.5);
      this.state.moisture = Math.max(0, this.state.moisture - moistureLossRate * dt);
    }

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

    if (s.phase === 'drying' && s.moisture <= 1 && s.dryEndTime === null) {
      s.dryEndTime = s.time;
      s.dryEndTemp = s.beanTemp;
      s.phase = 'development';
      this.onEvent?.('dryEnd', s.time, s.beanTemp);
    }

    if ((s.phase === 'development') && s.firstCrackTime === null) {
      const bean = this.bean;
      const fc1cTempMean = bean.roastMetrics.firstCrack.temp.mean;
      if (s.beanTemp >= fc1cTempMean - 2 && s.ror > 5) {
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
