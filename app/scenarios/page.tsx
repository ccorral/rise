import Link from 'next/link';

const SCENARIOS = [
  {
    id: 'the-stall',
    title: 'The Stall',
    description: 'RoR suddenly drops at 5–6 min. Diagnose over-cooling and recover within 60 seconds.',
    difficulty: 'Medium',
    teaches: 'Airflow cooling effect',
  },
  {
    id: 'heat-spike',
    title: 'The Heat Spike',
    description: 'Heat accidentally spikes to 100% at 8 min. Catch and correct before uneven roast damage.',
    difficulty: 'Medium',
    teaches: 'Machine responsiveness',
  },
  {
    id: 'late-for-1c',
    title: 'Running Late for First Crack',
    description: 'Roast is running slow. Hit first crack within a 20-second window without overshooting.',
    difficulty: 'Medium',
    teaches: 'Timing and momentum',
  },
  {
    id: 'uneven-roast',
    title: 'The Uneven Roast',
    description: 'Low drum speed has created uneven color. Bring color variance below 15% before first crack.',
    difficulty: 'Medium',
    teaches: 'Drum speed and evenness',
  },
];

export default function ScenariosPage() {
  return (
    <div className="min-h-screen bg-stone-50 p-6 md:p-12">
      <div className="max-w-2xl mx-auto">
        <Link href="/" className="text-sm text-stone-400 hover:text-stone-600 transition-colors">← Home</Link>
        <h1 className="mt-3 text-2xl font-bold text-stone-900">Scenario Challenges</h1>
        <p className="mt-1 text-stone-500 text-sm">Learn to recognize and recover from real roasting problems.</p>

        <div className="mt-8 flex flex-col gap-4">
          {SCENARIOS.map((s) => (
            <div
              key={s.id}
              className="bg-white border border-stone-200 rounded-2xl p-5 opacity-60"
            >
              <div className="flex items-start justify-between mb-1">
                <h2 className="font-semibold text-stone-800">{s.title}</h2>
                <span className="text-xs text-stone-400 bg-stone-100 px-2 py-0.5 rounded-full">{s.difficulty}</span>
              </div>
              <p className="text-sm text-stone-600 mb-2">{s.description}</p>
              <p className="text-xs text-amber-700">Teaches: {s.teaches}</p>
              <p className="text-xs text-stone-400 mt-2 italic">Coming soon</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
