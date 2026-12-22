'use client';

import { useState } from 'react';
import { LateLesson } from './LateLesson';
import { TryLate } from './TryLate';

// Watch the lesson, then try it yourself.
export function Drill() {
  const [mode, setMode] = useState<'watch' | 'try'>('watch');
  return mode === 'watch'
    ? <LateLesson onYourTurn={() => setMode('try')} />
    : <TryLate onLesson={() => setMode('watch')} />;
}
