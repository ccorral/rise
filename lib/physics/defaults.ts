import type { Controls } from './types';

// Starting settings for a new roast. Air, drum and preheat are the typical settings at
// charge in the calibration logs. Heat is lower than the logs' 90%: real operators raise
// the air as the roast goes on, which slows it, so at a steady 75% a roast nobody touches
// reaches first crack around the logs' typical 8:40.
export const DEFAULT_CONTROLS: Controls = { heat: 75, airflow: 30, drum: 85 };
export const DEFAULT_PREHEAT = 390; // °F
