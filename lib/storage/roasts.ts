'use client';

import type { CurvePoint, ControlEvent, SimState } from '@/lib/physics/types';

export interface RoastScore {
  total: number;
  accuracy: number;
  smoothness: number;
  development: number;
  decision: number;
  bonus: number;
}

export interface SavedRoast {
  id: string;
  timestamp: string;
  beanId: string;
  beanName: string;
  totalTime: number;
  finalBeanTemp: number;
  dryEndTime: number | null;
  dryEndTemp: number | null;
  firstCrackTime: number | null;
  firstCrackTemp: number | null;
  roastLevel: string;
  developmentPercent: number;
  curve: CurvePoint[];
  controls: ControlEvent[];
  score: RoastScore;
  feedback: string;
}

const STORAGE_KEY = 'rise_roasts';

export function saveRoast(roast: SavedRoast): void {
  const all = loadAllRoasts();
  all.unshift(roast);
  // keep last 100
  localStorage.setItem(STORAGE_KEY, JSON.stringify(all.slice(0, 100)));
}

export function loadAllRoasts(): SavedRoast[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function loadRoastById(id: string): SavedRoast | undefined {
  return loadAllRoasts().find((r) => r.id === id);
}

export function deleteRoast(id: string): void {
  const all = loadAllRoasts().filter((r) => r.id !== id);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
}

export function scoreRoast(
  state: SimState,
  curve: CurvePoint[],
  controls: ControlEvent[]
): RoastScore {
  let accuracy = 0;
  let smoothness = 0;
  let development = 0;
  let decision = 0;
  let bonus = 0;

  // Accuracy: was there a first crack and did we drop in a reasonable window?
  if (state.firstCrackTime !== null) {
    const devTime = (state.time - state.firstCrackTime) / 60; // minutes
    if (devTime >= 1.5 && devTime <= 2.5) accuracy = 30;
    else if (devTime >= 1.0 && devTime <= 3.0) accuracy = 22;
    else if (devTime >= 0.5) accuracy = 12;
    else accuracy = 5;
  }

  // Smoothness: RoR variance in development phase
  const devPoints = curve.filter((p) => {
    const dryEnd = state.dryEndTime ?? 210;
    return p.time > dryEnd && p.ror !== undefined;
  });
  if (devPoints.length > 2) {
    const rors = devPoints.map((p) => p.ror);
    const mean = rors.reduce((a, b) => a + b, 0) / rors.length;
    const variance = rors.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / rors.length;
    const stdDev = Math.sqrt(variance);
    if (stdDev < 1.5) smoothness = 20;
    else if (stdDev < 3) smoothness = 15;
    else if (stdDev < 5) smoothness = 10;
    else smoothness = 5;
  }

  // Development: post-1C time
  if (state.firstCrackTime !== null) {
    const devMin = (state.time - state.firstCrackTime) / 60;
    if (devMin >= 1.5 && devMin <= 2.5) development = 20;
    else if (devMin >= 1.0 && devMin <= 3.0) development = 15;
    else if (devMin > 0) development = 8;
  }

  // Decision quality: were controls reasonable throughout?
  const avgHeat = controls.reduce((a, b) => a + b.heat, 0) / Math.max(1, controls.length);
  const avgDrum = controls.reduce((a, b) => a + b.drum, 0) / Math.max(1, controls.length);
  if (avgHeat >= 40 && avgHeat <= 80 && avgDrum >= 50) decision = 20;
  else if (avgHeat >= 30 && avgHeat <= 90 && avgDrum >= 30) decision = 14;
  else decision = 6;

  const total = Math.min(100, accuracy + smoothness + development + decision + bonus);
  return { total, accuracy, smoothness, development, decision, bonus };
}

export function roastLevelFromTemp(beanTemp: number): string {
  if (beanTemp < 356) return 'Cinnamon';
  if (beanTemp < 376) return 'Light City';
  if (beanTemp < 401) return 'City';
  if (beanTemp < 416) return 'Full City';
  return 'Dark';
}

export function generateFeedback(score: RoastScore, state: SimState): string {
  const parts: string[] = [];

  if (score.smoothness >= 18) parts.push('Smooth, controlled adjustments throughout.');
  else if (score.smoothness < 10) parts.push('Erratic control changes hurt consistency — try smaller, slower adjustments.');

  if (state.firstCrackTime !== null) {
    const devMin = (state.time - state.firstCrackTime) / 60;
    if (devMin < 1.5) parts.push('Development time was short — let the roast develop longer post-crack for more complexity.');
    else if (devMin > 2.5) parts.push('Long development time may have baked out origin character — try dropping sooner.');
    else parts.push('Good development time after first crack.');
  } else {
    parts.push('First crack was not reached — increase heat earlier to develop the roast.');
  }

  if (score.decision < 10) parts.push('Drum speed was low for much of the roast — keep it above 60% for even results.');

  return parts.join(' ');
}
