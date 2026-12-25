import type { MetadataRoute } from 'next';

// Lets Rise be added to a phone's home screen and open full screen, like an app.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Rise: coffee roasting drills',
    short_name: 'Rise',
    description: 'Short coffee roasting drills. Watch how a roast goes wrong, then fix it yourself.',
    start_url: '/',
    display: 'standalone',
    background_color: '#a8ba7c',
    theme_color: '#dec462',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
