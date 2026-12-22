import type { Metadata, Viewport } from 'next';
import { Familjen_Grotesk } from 'next/font/google';
import './globals.css';

const familjen = Familjen_Grotesk({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'Rise: coffee roasting drills',
  description: 'Short coffee roasting drills. Watch how a roast goes wrong, then fix it yourself.',
};

export const viewport: Viewport = { themeColor: '#dec462' };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className={`${familjen.className} min-h-full`}>{children}</body>
    </html>
  );
}
