'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Lesson } from './Lesson';
import { TryCrackWindow } from './TryCrackWindow';
import { TryDrop } from './TryDrop';
import { TryListen } from './TryListen';
import { TryPhases } from './TryPhases';
import { drillById, type CrackWindowTry, type Drill, type DropTry, type ListenTry, type PhasesTry } from '@/lib/drills/catalog';

// Watch the lesson, then try it yourself.
export function DrillPlayer({ id }: { id: string }) {
  const drill = drillById(id)!;
  const router = useRouter();
  const [mode, setMode] = useState<'watch' | 'try'>('watch');
  const home = () => router.push('/');
  if (mode === 'watch') return <Lesson drill={drill} onYourTurn={() => setMode('try')} onHome={home} />;
  if (drill.try.kind === 'listen') return <TryListen drill={drill as Drill & { try: ListenTry }} onLesson={() => setMode('watch')} onHome={home} />;
  if (drill.try.kind === 'phases') return <TryPhases drill={drill as Drill & { try: PhasesTry }} onLesson={() => setMode('watch')} onHome={home} />;
  if (drill.try.kind === 'drop') return <TryDrop drill={drill as Drill & { try: DropTry }} onLesson={() => setMode('watch')} onHome={home} />;
  return <TryCrackWindow drill={drill as Drill & { try: CrackWindowTry }} onLesson={() => setMode('watch')} onHome={home} />;
}
