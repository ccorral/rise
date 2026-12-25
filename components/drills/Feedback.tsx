'use client';

import { useState } from 'react';
import { INK } from './chart';
import { feedbackUrl, type FeedbackKind } from '@/lib/feedback';

// Under a drill's result: was it clear? Either answer opens the feedback form with the drill and
// the answer filled in, so a note is optional but easy to add.
export function RateDrill({ drillId }: { drillId: string }) {
  const [rated, setRated] = useState<'up' | 'down' | null>(null);
  const up = feedbackUrl({ kind: 'feedback', page: 'drill', drill: drillId, rating: 'up' });
  const down = feedbackUrl({ kind: 'feedback', page: 'drill', drill: drillId, rating: 'down' });
  if (!up || !down) return null;
  if (rated) {
    return (
      <p className="mx-auto flex h-10 w-full max-w-xl items-center px-6 text-base" role="status">
        Thanks{rated === 'down' ? '. Tell us what was unclear in the form' : '. Add a note in the form if you like'}.
      </p>
    );
  }
  const button = 'flex size-10 items-center justify-center rounded-lg border-[3px] text-lg outline-offset-2 focus-visible:outline-3';
  return (
    <div className="mx-auto flex h-10 w-full max-w-xl items-center gap-3 px-6 text-base">
      <span>Was this drill clear?</span>
      <a href={up} target="_blank" rel="noopener" onClick={() => setRated('up')} className={button} style={{ borderColor: INK }} aria-label="Yes, it was clear">👍</a>
      <a href={down} target="_blank" rel="noopener" onClick={() => setRated('down')} className={button} style={{ borderColor: INK }} aria-label="No, it wasn’t clear">👎</a>
    </div>
  );
}

// Plain links to the form, for the home screen and the About page.
export function FeedbackLink({ kind, page, children, className }: { kind: FeedbackKind; page: string; children: React.ReactNode; className?: string }) {
  const href = feedbackUrl({ kind, page });
  if (!href) return null;
  return <a href={href} target="_blank" rel="noopener" className={className}>{children}</a>;
}
