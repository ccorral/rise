import type { Metadata, Viewport } from 'next';
import { Familjen_Grotesk } from 'next/font/google';
import './globals.css';

const familjen = Familjen_Grotesk({ subsets: ['latin'] });

const DESCRIPTION = 'Short coffee roasting drills. Watch how a roast goes wrong, then fix it yourself.';

// Shared links and preview images need the site's full address. On Vercel that's the production
// domain (a custom domain once one is added); elsewhere, the current Vercel address.
const SITE = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'https://rise-lemon-delta.vercel.app';

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: 'Rise: coffee roasting drills',
  description: DESCRIPTION,
  applicationName: 'Rise',
  openGraph: { type: 'website', siteName: 'Rise', title: 'Rise: coffee roasting drills', description: DESCRIPTION, url: '/' },
  twitter: { card: 'summary_large_image', title: 'Rise: coffee roasting drills', description: DESCRIPTION },
  appleWebApp: { capable: true, title: 'Rise', statusBarStyle: 'default' },
};

export const viewport: Viewport = { themeColor: '#dec462' };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className={`${familjen.className} min-h-full`}>{children}</body>
    </html>
  );
}
