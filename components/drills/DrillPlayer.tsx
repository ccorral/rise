'use client';

import { useRouter } from 'next/navigation';
import { startTransition, useEffect, useState, ViewTransition } from 'react';
import { track } from '@/lib/analytics';
import { Lesson } from './Lesson';
import { TryCrackWindow } from './TryCrackWindow';
import { TryDrop } from './TryDrop';
import { TryListen } from './TryListen';
import { TryPhases } from './TryPhases';
import { TryProbe } from './TryProbe';
import { TryQuiz } from './TryQuiz';
import { TryStall } from './TryStall';
import { drillById, type CrackWindowTry, type Drill, type DropTry, type ListenTry, type PhasesTry, type ProbeTry, type QuizTry, type StallTry } from '@/lib/drills/catalog';

// Watch the lesson, then try it yourself.
export function DrillPlayer({ id }: { id: string }) {
  const drill = drillById(id)!;
  const router = useRouter();
  const [mode, setModeNow] = useState<'watch' | 'try'>('watch');
  // Going back to the list slides the other way from opening a drill (see PageSlide).
  const home = () => router.push('/', { transitionTypes: ['nav-back'] });
  // Switching between the lesson and your turn is a transition, so the screens crossfade.
  const setMode = (next: 'watch' | 'try') => {
    if (next === 'try' && mode === 'watch') track({ name: 'lesson_finished', drill: id });
    startTransition(() => setModeNow(next));
  };
  useEffect(() => track({ name: 'drill_opened', drill: id }), [id]);
  return (
    <ViewTransition key={mode} enter="auto" exit="auto" default="none">
      <div>{screen(drill, mode, setMode, home)}</div>
    </ViewTransition>
  );
}

function screen(drill: Drill, mode: 'watch' | 'try', setMode: (m: 'watch' | 'try') => void, home: () => void) {
  if (mode === 'watch') return <Lesson drill={drill} onYourTurn={() => setMode('try')} onHome={home} />;
  if (drill.try.kind === 'listen') return <TryListen drill={drill as Drill & { try: ListenTry }} onLesson={() => setMode('watch')} onHome={home} />;
  if (drill.try.kind === 'probe') return <TryProbe drill={drill as Drill & { try: ProbeTry }} onLesson={() => setMode('watch')} onHome={home} />;
  if (drill.try.kind === 'quiz') return <TryQuiz drill={drill as Drill & { try: QuizTry }} onLesson={() => setMode('watch')} onHome={home} />;
  if (drill.try.kind === 'stall') return <TryStall drill={drill as Drill & { try: StallTry }} onLesson={() => setMode('watch')} onHome={home} />;
  if (drill.try.kind === 'phases') return <TryPhases drill={drill as Drill & { try: PhasesTry }} onLesson={() => setMode('watch')} onHome={home} />;
  if (drill.try.kind === 'drop') return <TryDrop drill={drill as Drill & { try: DropTry }} onLesson={() => setMode('watch')} onHome={home} />;
  return <TryCrackWindow drill={drill as Drill & { try: CrackWindowTry }} onLesson={() => setMode('watch')} onHome={home} />;
}
