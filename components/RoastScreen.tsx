'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from 'recharts';
import type { SimState, Controls, CurvePoint, ControlEvent, WorkerOutMessage } from '@/lib/physics/types';
import type { BeanProfile } from '@/lib/beans/profiles';
import { getBrowningState } from '@/lib/color/browning';
import { BeanIcon } from './BeanIcon';
import { DEFAULT_CONTROLS, DEFAULT_PREHEAT } from '@/lib/physics/defaults';
import { SliderPanel } from './SliderPanel';
import { EventLog } from './EventLog';
import {
  saveRoast, scoreRoast, roastLevelFromTemp, generateFeedback,
} from '@/lib/storage/roasts';


function fmt(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

interface RoastScreenProps {
  bean: BeanProfile;
  preheatTemp?: number;
}

export function RoastScreen({ bean, preheatTemp = DEFAULT_PREHEAT }: RoastScreenProps) {
  const router = useRouter();
  const workerRef = useRef<Worker | null>(null);
  const curveRef = useRef<CurvePoint[]>([]);
  const controlsRef = useRef<ControlEvent[]>([]);

  const [started, setStarted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [dropped, setDropped] = useState(false);
  const [controls, setControls] = useState<Controls>(DEFAULT_CONTROLS);
  const [state, setState] = useState<SimState | null>(null);
  const [displayCurve, setDisplayCurve] = useState<CurvePoint[]>([]);

  // Right after charge the probe cools fast, so the rate of rise is a large negative number
  // that means nothing yet. Like roasting software, show it only from the turning point.
  const turningPoint = displayCurve.find((p) => p.time > 10 && p.ror >= 0)?.time ?? null;
  const chartData = displayCurve.map((p) => (turningPoint !== null && p.time >= turningPoint ? p : { ...p, ror: null }));

  const color = state
    ? getBrowningState(state.browningIndex, state.colorVariance)
    : getBrowningState(0, 0);

  const startRoast = useCallback(() => {
    workerRef.current = new Worker(
      new URL('../lib/physics/worker.ts', import.meta.url),
      { type: 'module' }
    );

    workerRef.current.onmessage = (e: MessageEvent<WorkerOutMessage>) => {
      const msg = e.data;
      if (msg.type === 'tick') {
        setState(msg.state);
        const pt: CurvePoint = {
          time: Math.round(msg.state.time),
          beanTemp: Math.round(msg.state.beanTemp * 10) / 10,
          ror: Math.round(msg.state.ror * 10) / 10,
          browningIndex: msg.state.browningIndex,
        };
        curveRef.current = [...curveRef.current, pt];
        setDisplayCurve((prev) => [...prev, pt]);
      }
      if (msg.type === 'dropped') {
        setState(msg.state);
        handleDropped(msg.state);
      }
    };

    workerRef.current.postMessage({
      type: 'start',
      beanId: bean.id,
      controls,
      preheatTemp,
    });

    setStarted(true);
  }, [bean.id, controls, preheatTemp]);

  const handleControlChange = useCallback((c: Controls) => {
    setControls(c);
    workerRef.current?.postMessage({ type: 'controls', controls: c });
    if (state) {
      controlsRef.current.push({ time: Math.round(state.time), ...c });
    }
  }, [state]);

  const handleDrop = useCallback(() => {
    workerRef.current?.postMessage({ type: 'drop' });
    setDropped(true);
  }, []);

  const handleDropped = useCallback((finalState: SimState) => {
    const score = scoreRoast(finalState, curveRef.current, controlsRef.current);
    const feedback = generateFeedback(score, finalState);
    const id = `roast_${Date.now()}`;

    saveRoast({
      id,
      timestamp: new Date().toISOString(),
      beanId: bean.id,
      beanName: bean.name,
      totalTime: finalState.time,
      finalBeanTemp: finalState.beanTemp,
      dryEndTime: finalState.dryEndTime,
      dryEndTemp: finalState.dryEndTemp,
      firstCrackTime: finalState.firstCrackTime,
      firstCrackTemp: finalState.firstCrackTemp,
      roastLevel: roastLevelFromTemp(finalState.beanTemp),
      developmentPercent: finalState.firstCrackTime
        ? ((finalState.time - finalState.firstCrackTime) / finalState.time) * 100
        : 0,
      curve: curveRef.current,
      controls: controlsRef.current,
      score,
      feedback,
    });

    router.push(`/roast/${id}`);
  }, [bean, router]);

  const togglePause = useCallback(() => {
    if (paused) {
      workerRef.current?.postMessage({ type: 'resume' });
      setPaused(false);
    } else {
      workerRef.current?.postMessage({ type: 'pause' });
      setPaused(true);
    }
  }, [paused]);

  useEffect(() => {
    return () => {
      workerRef.current?.postMessage({ type: 'reset' });
      workerRef.current?.terminate();
    };
  }, []);

  const phase = state?.phase ?? 'drying';
  const phaseLabel: Record<string, string> = {
    preheat: 'Preheat',
    drying: 'Drying Phase (1/4)',
    development: 'Development (2/4)',
    post1c: 'Post First Crack (3/4)',
    dropped: 'Dropped',
  };

  return (
    <div className="min-h-screen bg-stone-50 p-4 md:p-8">
      <div className="max-w-4xl mx-auto flex flex-col gap-6">

        {/* Header */}
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-xl font-bold text-stone-900">{bean.name}</h1>
            <p className="text-sm text-stone-500">{bean.region} · {bean.processing}</p>
          </div>
          {state && (
            <div className="text-right">
              <div className="text-3xl font-mono font-bold text-stone-900">{fmt(state.time)}</div>
              <div className="text-xs text-stone-500">{phaseLabel[phase]}</div>
            </div>
          )}
        </div>

        {/* Stats row */}
        {state && (
          <div className="grid grid-cols-3 gap-4">
            <div className="bg-white rounded-xl p-4 shadow-sm border border-stone-100 text-center">
              <div className="text-2xl font-mono font-bold text-amber-700">{Math.round(state.beanTemp)}°F</div>
              <div className="text-xs text-stone-500 mt-1">Bean Temp</div>
            </div>
            <div className="bg-white rounded-xl p-4 shadow-sm border border-stone-100 text-center">
              <div className="text-2xl font-mono font-bold text-stone-800">
                {turningPoint === null ? '—' : `${state.ror >= 0 ? '+' : ''}${state.ror.toFixed(1)}`}
              </div>
              <div className="text-xs text-stone-500 mt-1">RoR °F/min</div>
            </div>
            <div className="bg-white rounded-xl p-4 shadow-sm border border-stone-100 flex flex-col items-center justify-center">
              <BeanIcon
                size={40}
                hex={color.hex}
                lightHex={color.lightHex}
                darkHex={color.darkHex}
                variance={state.colorVariance}
                label={color.label}
                agtron={color.agtron}
              />
            </div>
          </div>
        )}

        {/* Chart */}
        <div className="bg-white rounded-xl p-4 shadow-sm border border-stone-100">
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={chartData} margin={{ top: 4, right: 8, bottom: 4, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
              <XAxis
                dataKey="time"
                tickFormatter={(v) => fmt(v)}
                tick={{ fontSize: 11 }}
                label={{ value: 'Time', position: 'insideBottomRight', offset: -4, fontSize: 11 }}
              />
              <YAxis yAxisId="temp" domain={[150, 450]} tick={{ fontSize: 11 }} unit="°F" width={48} />
              <YAxis yAxisId="ror" orientation="right" domain={[-5, 25]} tick={{ fontSize: 11 }} unit="°F/m" width={52} />
              <Tooltip
                formatter={(value, name) =>
                  name === 'Bean Temp' ? [`${value}°F`, name] : [`${value}°F/min`, name]
                }
                labelFormatter={(v) => fmt(Number(v))}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Line yAxisId="temp" type="monotone" dataKey="beanTemp" name="Bean Temp" stroke="#b45309" dot={false} strokeWidth={2} isAnimationActive={false} />
              <Line yAxisId="ror" type="monotone" dataKey="ror" name="RoR" stroke="#78716c" dot={false} strokeWidth={1.5} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Controls + events */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl p-5 shadow-sm border border-stone-100">
            <h2 className="text-sm font-semibold text-stone-700 mb-4">Controls</h2>
            <SliderPanel
              controls={controls}
              onChange={handleControlChange}
              disabled={!started || dropped}
            />
          </div>

          <div className="bg-white rounded-xl p-5 shadow-sm border border-stone-100 flex flex-col gap-4">
            {state && (
              <EventLog
                dryEndTime={state.dryEndTime}
                dryEndTemp={state.dryEndTemp}
                firstCrackTime={state.firstCrackTime}
                firstCrackTemp={state.firstCrackTemp}
              />
            )}
          </div>
        </div>

        {/* Action buttons */}
        <div className="flex gap-3 justify-center">
          {!started ? (
            <button
              onClick={startRoast}
              className="px-8 py-3 bg-amber-700 hover:bg-amber-800 text-white font-semibold rounded-xl transition-colors"
            >
              Charge Beans
            </button>
          ) : (
            <>
              <button
                onClick={togglePause}
                disabled={dropped}
                className="px-6 py-2.5 bg-stone-200 hover:bg-stone-300 text-stone-800 font-medium rounded-xl transition-colors disabled:opacity-40"
              >
                {paused ? 'Resume' : 'Pause'}
              </button>
              <button
                onClick={handleDrop}
                disabled={dropped}
                className="px-6 py-2.5 bg-amber-700 hover:bg-amber-800 text-white font-semibold rounded-xl transition-colors disabled:opacity-40"
              >
                Drop Beans
              </button>
            </>
          )}
        </div>

      </div>
    </div>
  );
}
