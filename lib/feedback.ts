// Feedback and suggestions go to a Tally form (tally.so), opened in a new tab with a few hidden
// fields filled in so each response says where it came from. With no form set, no feedback
// links show anywhere.
//
// The Tally form should have these hidden fields: kind, drill, rating, page.
// Form IDs are public (they're in every link), so the live form's ID lives here; set
// NEXT_PUBLIC_TALLY_FORM_ID to point a build at another form, or to '' to hide feedback.
export const TALLY_FORM_ID = process.env.NEXT_PUBLIC_TALLY_FORM_ID ?? '5X2oMQ';

export type FeedbackKind = 'feedback' | 'suggestion';

export function feedbackUrl(fields: { kind: FeedbackKind; page: string; drill?: string; rating?: 'up' | 'down' }): string | null {
  if (!TALLY_FORM_ID) return null;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(fields)) if (value) params.set(key, value);
  return `https://tally.so/r/${TALLY_FORM_ID}?${params}`;
}
