'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Lesson } from './Lesson';
import { TryCrackWindow } from './TryCrackWindow';
import { TryDrop } from './TryDrop';
import { drillById, type CrackWindowTry, type Drill, type DropTry } from '@/lib/drills/catalog';

// Watch the lesson, then try it yourself.
export function DrillPlayer({ id }: { id: string }) {
  const drill = drillById(id)!;
  const router = useRouter();
  const [mode, setMode] = useState<'watch' | 'try'>('watch');
  const home = () => router.push('/');
  if (mode === 'watch') return <Lesson drill={drill} onYourTurn={() => setMode('try')} onHome={home} />;
  if (drill.try.kind === 'drop') return <TryDrop drill={drill as Drill & { try: DropTry }} onLesson={() => setMode('watch')} onHome={home} />;
  return <TryCrackWindow drill={drill as Drill & { try: CrackWindowTry }} onLesson={() => setMode('watch')} onHome={home} />;
}
