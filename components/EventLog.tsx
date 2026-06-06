'use client';

interface RoastEvent {
  label: string;
  time: number | null;
  temp: number | null;
}

interface EventLogProps {
  dryEndTime: number | null;
  dryEndTemp: number | null;
  firstCrackTime: number | null;
  firstCrackTemp: number | null;
}

function fmt(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function EventLog({ dryEndTime, dryEndTemp, firstCrackTime, firstCrackTemp }: EventLogProps) {
  const events: RoastEvent[] = [
    { label: 'Dry End', time: dryEndTime, temp: dryEndTemp },
    { label: 'First Crack', time: firstCrackTime, temp: firstCrackTemp },
  ];

  return (
    <div className="flex flex-col gap-1">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-stone-500">Events</h3>
      {events.map(({ label, time, temp }) => (
        <div key={label} className="flex items-center gap-2 text-sm">
          <span
            className={`w-2 h-2 rounded-full flex-shrink-0 ${time !== null ? 'bg-amber-600' : 'bg-stone-300'}`}
          />
          <span className="text-stone-700 w-24">{label}</span>
          {time !== null ? (
            <span className="font-mono text-stone-900">
              {fmt(time)} @ {Math.round(temp!)}°F
            </span>
          ) : (
            <span className="text-stone-400 italic">pending</span>
          )}
        </div>
      ))}
    </div>
  );
}
