import { ViewTransition } from 'react';

// A drill's name. The same name on the home screen and in the drill moves between the two
// during a page transition, so you can see which drill you opened.
export function DrillTitle({ id, children, className }: { id: string; children: React.ReactNode; className?: string }) {
  return (
    <ViewTransition name={`drill-title-${id}`} share="morph" default="none">
      <span className={className ?? 'inline-block'}>{children}</span>
    </ViewTransition>
  );
}
