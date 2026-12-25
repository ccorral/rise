// Anonymous usage counts through PostHog (posthog.com): which drills people open, finish and pass,
// and how they rate them. Set up in instrumentation-client.ts. With no key, nothing is sent and
// track() does nothing.
//
// No cookies or browser storage: each visit is a fresh anonymous visitor, so nothing follows a
// person between visits. No names, emails or other personal details are ever sent.
import posthog from 'posthog-js';

// Project keys are public (they ship in every page that uses PostHog), so the live one can live
// here; set NEXT_PUBLIC_POSTHOG_KEY to send a build's events elsewhere, or to '' to turn them off.
export const POSTHOG_KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY ?? 'phc_tWsTa6qhKPva4uryGpxVXpS9Kyc9oRLhv7wdEXBrP3dr';
export const POSTHOG_HOST = process.env.NEXT_PUBLIC_POSTHOG_HOST ?? 'https://us.i.posthog.com';
export const analyticsOn = POSTHOG_KEY !== '';

export type Event =
  | { name: 'drill_opened'; drill: string }
  | { name: 'lesson_finished'; drill: string }
  | { name: 'try_finished'; drill: string; passed: boolean; tries: number }
  | { name: 'drill_rated'; drill: string; rating: 'up' | 'down' }
  | { name: 'feedback_opened'; kind: 'feedback' | 'suggestion'; page: string; drill?: string };

export function track({ name, ...properties }: Event) {
  if (!analyticsOn) return;
  try {
    // Sent at once rather than batched: with nothing kept in browser storage, a batch still
    // waiting when the page closes or the phone switches apps would be lost. Rise sends only a
    // few events a visit, so there's nothing to save by batching.
    posthog.capture(name, properties, { send_instantly: true });
  } catch {
    // Analytics must never break a drill.
  }
}
