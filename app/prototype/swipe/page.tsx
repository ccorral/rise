import type { Metadata } from 'next';
import { Familjen_Grotesk } from 'next/font/google';
import { Drill } from './Drill';

const familjen = Familjen_Grotesk({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'Swipe prototype | Rise',
  robots: { index: false },
};

export default function SwipePrototypePage() {
  return (
    <div className={familjen.className}>
      <Drill />
    </div>
  );
}
