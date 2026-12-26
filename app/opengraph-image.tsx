import { ImageResponse } from 'next/og';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { DRILLS } from '@/lib/drills/catalog';
import { CRACK_TEMP, simulate } from '@/lib/drills/sim';

// The picture a shared link shows: the name, what RoastCoach is, and a real simulated roast, on the
// colors the course browns through.
export const alt = 'RoastCoach: practice common coffee roasting scenarios, with a roast curve from charge to drop';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

const INK = '#231c10';

export default async function Image() {
  const [regular, semibold] = await Promise.all([
    readFile(join(process.cwd(), 'assets/fonts/familjen-400.ttf')),
    readFile(join(process.cwd(), 'assets/fonts/familjen-600.ttf')),
  ]);

  // The roast the curve lesson shows: 500 g, drum at 390°F, steady 75% heat, dropped after crack.
  const run = simulate({ batch: 500, preheat: 390, heat: () => 0.75 }, 2.2);
  const W = 560, H = 360;
  const x = (m: number) => 10 + (m / 12) * (W - 20);
  const y = (t: number) => H - 20 - ((t - 200) / (420 - 200)) * (H - 40);
  const curve = run.points.filter((_, i) => i % 3 === 0).map((p, i) => `${i ? 'L' : 'M'}${x(p.minute).toFixed(1)},${y(p.temp).toFixed(1)}`).join(' ');
  const end = run.points[run.points.length - 1];

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%', height: '100%', display: 'flex', color: INK, fontFamily: 'Familjen',
          backgroundImage: 'linear-gradient(90deg, rgb(168 186 124) 0%, rgb(222 196 98) 55%, rgb(214 150 82) 100%)',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', width: 600, padding: '0 0 0 72px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', fontSize: 150, fontWeight: 600, lineHeight: 0.92, letterSpacing: -5 }}>
            <span>Roast</span>
            <span>Coach</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', fontSize: 38, lineHeight: 1.2, marginTop: 28 }}>
            <span>Practice common</span>
            <span>roasting scenarios,</span>
            <span>one short drill at a time.</span>
          </div>
          <div style={{ fontSize: 28, marginTop: 32, opacity: 0.8 }}>{`${DRILLS.length} drills · free · no account`}</div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 1 }}>
          <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
            <path d={curve} fill="none" stroke={INK} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />
            {run.crack !== null && <circle cx={x(run.crack)} cy={y(CRACK_TEMP)} r={13} fill="rgb(222 196 98)" stroke={INK} strokeWidth={6} />}
            <circle cx={x(end.minute)} cy={y(end.temp)} r={14} fill={INK} />
          </svg>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: 'Familjen', data: regular, style: 'normal', weight: 400 },
        { name: 'Familjen', data: semibold, style: 'normal', weight: 600 },
      ],
    },
  );
}
