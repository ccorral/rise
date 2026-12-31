'use client';

import { useState } from 'react';
import { AirTrack, INK, Mark, MinuteTicks, beanColor, pointsPath, roastScale, useChartSize } from './chart';
import { DrillTitle } from './DrillTitle';
import { RateDrill } from './Feedback';
import { NavButton } from './Slider';
import { probeAt } from '@/lib/drills/airLogs';
import type { Drill, QuizTry } from '@/lib/drills/catalog';
import { recordTry } from '@/lib/drills/progress';

const GROUND = beanColor(330);

type Stage = 'ready' | 'asking' | 'answered' | 'done';
// Most right is enough to finish a quiz: one wrong answer is allowed.
const MISSES_ALLOWED = 1;

// A question's options in this attempt's order, and which of them is right.
type Shuffled = { options: string[]; right: number };

function shuffle(options: string[]): Shuffled {
  const order = options.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return { options: order.map((i) => options[i]), right: order.indexOf(0) };
}

export function TryQuiz({ drill, onLesson, onHome }: { drill: Drill & { try: QuizTry }; onLesson: () => void; onHome: () => void }) {
  const t = drill.try;
  const log = t.log;
  const [stage, setStage] = useState<Stage>('ready');
  const [order, setOrder] = useState<Shuffled[]>([]);
  const [picks, setPicks] = useState<number[]>([]);
  const [chartRef, { width, height }] = useChartSize();
  const { x, y } = roastScale(width, height);

  const index = picks.length - (stage === 'answered' ? 1 : 0);
  const question = t.questions[index];
  const shuffled = order[index];
  const correct = picks.filter((p, i) => p === order[i].right).length;

  const start = () => {
    setOrder(t.questions.map((q) => shuffle(q.options)));
    setPicks([]);
    setStage('asking');
  };
  const answer = (i: number) => {
    const next = [...picks, i];
    setPicks(next);
    setStage('answered');
    if (next.length === t.questions.length) recordTry(drill.id, next.filter((p, j) => p !== order[j].right).length, MISSES_ALLOWED);
  };
  const advance = () => setStage(picks.length === t.questions.length ? 'done' : 'asking');

  let title = 'Your turn';
  let body = t.intro;
  if (stage === 'asking') { title = question.prompt; body = ''; }
  if (stage === 'answered') {
    const right = picks[index] === shuffled.right;
    title = right ? 'Right' : `Not quite: ${shuffled.options[shuffled.right].toLowerCase()}`;
    body = right ? question.right : question.wrong;
  }
  if (stage === 'done') {
    title = `${correct} of ${t.questions.length} right`;
    const missed = t.questions.length - correct;
    body = missed === 0
      ? 'You can read a roaster’s air steps, and you know to test air on your own machine.'
      : missed <= MISSES_ALLOWED
        ? 'That’s enough to finish this drill. Have another look at the one you missed.'
        : `Get ${t.questions.length - MISSES_ALLOWED} of ${t.questions.length} right to finish this drill. Go back over the ones you missed, or watch the lesson again.`;
  }

  return (
    <main className="flex h-dvh min-h-[600px] flex-col overflow-hidden" style={{ backgroundColor: GROUND, color: INK }}>
      <h1 className="sr-only">{drill.title}: your turn</h1>
      <div className="mx-auto flex w-full max-w-xl items-start justify-between px-6 pt-6 tabular-nums">
        <div>
          <div className="text-6xl font-semibold leading-none tracking-tight">{stage === 'ready' ? t.questions.length : `${Math.min(index + 1, t.questions.length)}/${t.questions.length}`}</div>
          <div className="mt-2 text-lg">{stage === 'ready' ? 'questions' : stage === 'done' ? 'answered' : 'question'}</div>
        </div>
        <div className="max-w-[9rem] text-right text-lg leading-tight"><DrillTitle id={drill.id}>{drill.title}</DrillTitle><br /><span className="opacity-75">{log.batch} g, logged</span></div>
      </div>

      <div ref={chartRef} className="relative mx-auto min-h-0 w-full max-w-3xl flex-1 overflow-hidden">
        <svg width={width} height={height} className="absolute inset-0" aria-hidden="true">
          <MinuteTicks x={x} height={height} minutes={[3, 6, 9, 12]} />
          <AirTrack steps={log.air} end={log.events.drop} x={x} height={height} />
          <path d={pointsPath(log.probe.map(([minute, temp]) => ({ minute, temp })), x, y)} fill="none" stroke={INK} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
          <Mark x={x(log.events.firstCrack)} y={y(probeAt(log, log.events.firstCrack))} label="First crack" color={GROUND} />
          <circle cx={x(log.events.drop)} cy={y(probeAt(log, log.events.drop))} r={9} fill={INK} />
        </svg>
      </div>

      <div className="mx-auto mt-4 min-h-28 w-full max-w-xl shrink-0 px-6" aria-live="polite">
        <h2 className="text-balance text-[1.6rem] font-semibold leading-[1.1] tracking-tight">{title}</h2>
        {body && <p className="mt-3 max-w-[42ch] text-lg leading-snug">{body}</p>}
      </div>

      {stage === 'asking' && (
        <div className="mx-auto grid w-full max-w-xl grid-cols-2 gap-2 px-6 pb-6 pt-3" role="group" aria-label="Answers">
          {shuffled.options.map((o, i) => (
            <button
              key={o}
              type="button"
              onClick={() => answer(i)}
              className="min-h-14 rounded-lg border-[3px] px-2 py-2 text-base font-semibold leading-tight outline-offset-2 focus-visible:outline-3"
              style={{ borderColor: INK }}
            >
              {o}
            </button>
          ))}
        </div>
      )}

      {stage === 'done' && <RateDrill drillId={drill.id} />}
      {stage !== 'asking' && (
        <nav aria-label="Drill" className="mx-auto flex w-full max-w-xl items-center justify-between gap-2 px-6 pb-6 pt-3">
          {stage === 'ready' && (
            <>
              <NavButton onClick={onLesson} ground={GROUND}>Lesson</NavButton>
              <NavButton onClick={start} primary ground={GROUND}>Start</NavButton>
            </>
          )}
          {stage === 'answered' && (
            <>
              <span />
              <NavButton onClick={advance} primary ground={GROUND}>{picks.length === t.questions.length ? 'See score' : 'Next question'}</NavButton>
            </>
          )}
          {stage === 'done' && (
            <>
              <NavButton onClick={onHome} ground={GROUND}>Drills</NavButton>
              <NavButton onClick={onLesson} ground={GROUND}>Lesson</NavButton>
              <NavButton onClick={start} primary ground={GROUND}>Try again</NavButton>
            </>
          )}
        </nav>
      )}
    </main>
  );
}
