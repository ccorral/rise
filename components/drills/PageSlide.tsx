import { ViewTransition } from 'react';

// Wraps a page so navigations tagged 'nav-forward' (home → drill) and 'nav-back' (drill → home)
// slide it in that direction, like swiping through a lesson. Untagged navigations, such as the
// first load or the browser's back button, don't animate. The slides are in globals.css.
const SLIDES = { 'nav-forward': 'nav-forward', 'nav-back': 'nav-back', default: 'none' };

export function PageSlide({ children }: { children: React.ReactNode }) {
  return (
    <ViewTransition enter={SLIDES} exit={SLIDES} default="none">
      {children}
    </ViewTransition>
  );
}
