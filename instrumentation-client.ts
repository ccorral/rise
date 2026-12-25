// Runs before the app starts: sets up anonymous usage counts (see lib/analytics.ts).
import posthog from 'posthog-js';
import { POSTHOG_HOST, POSTHOG_KEY } from '@/lib/analytics';

if (POSTHOG_KEY) {
  try {
    posthog.init(POSTHOG_KEY, {
      api_host: POSTHOG_HOST,
      persistence: 'memory',          // no cookies or local storage
      person_profiles: 'never',       // anonymous events only
      capture_pageview: 'history_change',
      capture_pageleave: false,
      autocapture: false,             // only the events Rise sends on purpose
      disable_session_recording: true,
      disable_surveys: true,
      advanced_disable_flags: true,   // no feature flags, so no extra request on load
    });
  } catch {
    // Analytics must never stop the app from starting.
  }
}
