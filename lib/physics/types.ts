export type RoastPhase =
  | 'preheat'
  | 'drying'
  | 'development'
  | 'post1c'
  | 'dropped';

export interface Controls {
  heat: number;     // 0-100
  airflow: number;  // 0-100
  drum: number;     // 0-100
}

export interface SimState {
  time: number;              // seconds since charge
  beanTemp: number;          // °F
  drumTemp: number;          // °F
  inletTemp: number;         // °F
  ror: number;               // °F/min (rolling 30s)
  moisture: number;          // % remaining (0-100)
  browningIndex: number;     // cumulative Maillard index
  colorVariance: number;     // 0-1, unevenness
  phase: RoastPhase;
  dryEndTime: number | null; // seconds
  dryEndTemp: number | null;
  firstCrackTime: number | null;
  firstCrackTemp: number | null;
  controls: Controls;
}

export interface CurvePoint {
  time: number;
  beanTemp: number;
  ror: number;
  browningIndex: number;
}

export interface ControlEvent {
  time: number;
  heat: number;
  airflow: number;
  drum: number;
}

export type WorkerInMessage =
  | { type: 'start'; beanId: string; controls: Controls; preheatTemp: number }
  | { type: 'controls'; controls: Controls }
  | { type: 'drop' }
  | { type: 'pause' }
  | { type: 'resume' }
  | { type: 'reset' };

export type WorkerOutMessage =
  | { type: 'tick'; state: SimState }
  | { type: 'event'; event: 'dryEnd' | 'firstCrack'; time: number; temp: number }
  | { type: 'dropped'; state: SimState };
