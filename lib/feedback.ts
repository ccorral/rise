// Feedback and suggestions go to a Tally form (tally.so), opened in a new tab with a few hidden
// fields filled in so each response says where it came from. Until a form is set, no feedback
// links show anywhere.
//
// The Tally form should have these hidden fields: kind, drill, rating, page.
export const TALLY_FORM_ID = process.env.NEXT_PUBLIC_TALLY_FORM_ID ?? '';

export type FeedbackKind = 'feedback' | 'suggestion';

export function feedbackUrl(fields: { kind: FeedbackKind; page: string; drill?: string; rating?: 'up' | 'down' }): string | null {
  if (!TALLY_FORM_ID) return null;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(fields)) if (value) params.set(key, value);
  return `https://tally.so/r/${TALLY_FORM_ID}?${params}`;
}
