'use client';

import { useState } from 'react';
import { SwipeStory } from './SwipeStory';
import { TryStall } from './TryStall';

// Watch the lesson, then try it yourself.
export function Drill() {
  const [mode, setMode] = useState<'watch' | 'try'>('watch');
  return mode === 'watch'
    ? <SwipeStory onYourTurn={() => setMode('try')} />
    : <TryStall onLesson={() => setMode('watch')} />;
}
