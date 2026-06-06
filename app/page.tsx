import Link from 'next/link';
import { BEAN_PROFILES } from '@/lib/beans/profiles';

const PROCESSING_COLORS: Record<string, string> = {
  Washed: 'bg-sky-100 text-sky-700',
  Natural: 'bg-rose-100 text-rose-700',
  Honey: 'bg-amber-100 text-amber-700',
  'Wet-Hulled': 'bg-emerald-100 text-emerald-700',
};

export default function HomePage() {
  return (
    <main className="min-h-screen bg-stone-50 p-6 md:p-12">
      <div className="max-w-3xl mx-auto">

        <div className="mb-10">
          <h1 className="text-4xl font-bold text-stone-900 tracking-tight">Rise</h1>
          <p className="mt-2 text-stone-500 text-lg">
            A coffee roasting simulator. Select a bean to start.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-10">
          {BEAN_PROFILES.map((bean) => (
            <Link
              key={bean.id}
              href={`/roast?bean=${bean.id}`}
              className="group bg-white border border-stone-200 rounded-2xl p-5 hover:border-amber-400 hover:shadow-md transition-all"
            >
              <div className="flex items-start justify-between mb-2">
                <div>
                  <h2 className="font-semibold text-stone-900 group-hover:text-amber-800 transition-colors">
                    {bean.name}
                  </h2>
                  <p className="text-xs text-stone-500">{bean.region}</p>
                </div>
                <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${PROCESSING_COLORS[bean.processing]}`}>
                  {bean.processing}
                </span>
              </div>
              <p className="text-sm text-stone-600 leading-snug">{bean.description}</p>
              <div className="mt-3 flex flex-wrap gap-1">
                {bean.flavorProfile.light.map((f) => (
                  <span key={f} className="text-xs bg-stone-100 text-stone-600 px-2 py-0.5 rounded-full">{f}</span>
                ))}
              </div>
            </Link>
          ))}
        </div>

        <div className="flex gap-4">
          <Link
            href="/history"
            className="text-sm text-stone-500 hover:text-stone-800 underline underline-offset-2 transition-colors"
          >
            Roast History
          </Link>
          <Link
            href="/scenarios"
            className="text-sm text-stone-500 hover:text-stone-800 underline underline-offset-2 transition-colors"
          >
            Scenario Challenges
          </Link>
        </div>

      </div>
    </main>
  );
}
