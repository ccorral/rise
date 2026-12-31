'use client';

import { useSyncExternalStore } from 'react';
import { track } from '@/lib/analytics';

// Progress is kept on this device only (localStorage), so there are no accounts.
export type DrillProgress = {
  tries: number;
  passed: boolean;
  bestOffBy: number | null; // seconds outside the target on the best try; 0 = inside
};
export type Progress = Record<string, DrillProgress>;

const KEY = 'rise:progress:v1';
const EMPTY: Progress = {};
const NEVER = 999; // seconds, for a roast that never reached its event
let cache: Progress | null = null;
const listeners = new Set<() => void>();

function read(): Progress {
  if (cache) return cache;
  try {
    cache = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Progress;
  } catch {
    cache = {};
  }
  return cache;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      cache = null;
      listener();
    }
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

// A try passes when it's off by no more than `allowed`: 0 for timing drills, where any miss
// counts, and the wrong answers a quiz allows.
export function recordTry(drillId: string, offBySeconds: number, allowed = 0) {
  const offBy = Number.isFinite(offBySeconds) ? Math.round(offBySeconds) : NEVER;
  const passed = offBy <= allowed;
  const all = read();
  const before = all[drillId] ?? { tries: 0, passed: false, bestOffBy: null };
  cache = {
    ...all,
    [drillId]: {
      tries: before.tries + 1,
      passed: before.passed || passed,
      bestOffBy: before.bestOffBy === null ? offBy : Math.min(before.bestOffBy, offBy),
    },
  };
  try {
    localStorage.setItem(KEY, JSON.stringify(cache));
  } catch {
    // Storage can be full or blocked (private browsing); progress then lasts this visit.
  }
  listeners.forEach((l) => l());
  track({ name: 'try_finished', drill: drillId, passed, tries: before.tries + 1 });
}

export function useProgress(): Progress {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}
