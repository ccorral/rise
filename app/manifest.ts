import type { MetadataRoute } from 'next';

// Lets RoastDojo be added to a phone's home screen and open full screen, like an app.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'RoastDojo: coffee roasting drills',
    short_name: 'RoastDojo',
    description: 'Practice common roasting scenarios, one short drill at a time.',
    start_url: '/',
    display: 'standalone',
    background_color: '#f4ecdc',
    theme_color: '#f4ecdc',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
