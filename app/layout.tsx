import type { Metadata, Viewport } from 'next';
import { Familjen_Grotesk } from 'next/font/google';
import './globals.css';

const familjen = Familjen_Grotesk({ subsets: ['latin'] });

const DESCRIPTION = 'Practice common roasting scenarios, one short drill at a time.';

// Shared links and preview images need the site's full address. On Vercel that's the production
// domain (a custom domain once one is added); elsewhere, the current Vercel address.
const SITE = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'https://rise-lemon-delta.vercel.app';

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: 'RoastCoach: coffee roasting drills',
  description: DESCRIPTION,
  applicationName: 'RoastCoach',
  openGraph: { type: 'website', siteName: 'RoastCoach', title: 'RoastCoach: coffee roasting drills', description: DESCRIPTION, url: '/' },
  twitter: { card: 'summary_large_image', title: 'RoastCoach: coffee roasting drills', description: DESCRIPTION },
  appleWebApp: { capable: true, title: 'RoastCoach', statusBarStyle: 'default' },
};

export const viewport: Viewport = { themeColor: '#dec462' };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className={`${familjen.className} min-h-full`}>{children}</body>
    </html>
  );
}
