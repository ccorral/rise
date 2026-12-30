'use client';

import { useState } from 'react';
import { INK } from './chart';
import { analyticsOn, track } from '@/lib/analytics';
import { feedbackUrl, type FeedbackKind } from '@/lib/feedback';

const BUTTON = 'flex size-10 items-center justify-center rounded-lg border-[3px] text-lg outline-offset-2 focus-visible:outline-3';
const LINK = 'underline decoration-2 underline-offset-2';

// Under a drill's result: was it clear? A tap is recorded on the spot, then offers the feedback
// form for anyone with more to say. Without analytics, a tap opens the form instead, so the
// rating isn't lost.
// With a note, it asks about the coach’s note instead of the drill.
export function RateDrill({ drillId, noteId }: { drillId: string; noteId?: string }) {
  const [rated, setRated] = useState<'up' | 'down' | null>(null);
  const formFor = (rating: 'up' | 'down') => feedbackUrl({ kind: 'feedback', page: 'drill', drill: drillId, rating });
  if (!analyticsOn && !formFor('up')) return null;

  if (rated) {
    const form = formFor(rated);
    return (
      <p className="mx-auto flex mt-3 mb-2 h-10 w-full max-w-xl items-center gap-2 px-6 text-base" role="status">
        <span>Thanks!</span>
        {analyticsOn && form && (
          <a href={form} target="_blank" rel="noopener" className={LINK} onClick={() => track({ name: 'feedback_opened', kind: 'feedback', page: 'drill', drill: drillId })}>
            {rated === 'down' ? 'Tell us what was unclear' : 'Add a note'}
          </a>
        )}
      </p>
    );
  }

  const rate = (rating: 'up' | 'down') => {
    track(noteId ? { name: 'note_rated', drill: drillId, note: noteId, rating } : { name: 'drill_rated', drill: drillId, rating });
    setRated(rating);
  };
  const choice = (rating: 'up' | 'down', label: string, emoji: string) => analyticsOn
    ? <button type="button" onClick={() => rate(rating)} className={BUTTON} style={{ borderColor: INK }} aria-label={label}>{emoji}</button>
    : <a href={formFor(rating)!} target="_blank" rel="noopener" onClick={() => setRated(rating)} className={BUTTON} style={{ borderColor: INK }} aria-label={label}>{emoji}</a>;
  return (
    <div className="mx-auto flex mt-3 mb-2 h-10 w-full max-w-xl items-center gap-3 px-6 text-base">
      <span>{noteId ? 'Was the note helpful?' : 'Was this drill clear?'}</span>
      {choice('up', noteId ? 'Yes, it helped' : 'Yes, it was clear', '👍')}
      {choice('down', noteId ? 'No, it didn’t help' : 'No, it wasn’t clear', '👎')}
    </div>
  );
}

// Plain links to the form, for the home screen and the About page.
export function FeedbackLink({ kind, page, children, className }: { kind: FeedbackKind; page: string; children: React.ReactNode; className?: string }) {
  const href = feedbackUrl({ kind, page });
  if (!href) return null;
  return <a href={href} target="_blank" rel="noopener" className={className} onClick={() => track({ name: 'feedback_opened', kind, page })}>{children}</a>;
}
