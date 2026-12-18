import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Aurum Alert — Indian Bullion Desk',
    short_name: 'Aurum Alert',
    description:
      'Real-time 24K & 22K Gold and Fine Silver 999 spot rates in INR with 3D WebGL inspection, personal vault P&L, retail bill estimator, live news, and 07:00 AM IST Telegram alerts.',
    start_url: '/',
    display: 'standalone',
    background_color: '#DFE9E3',
    theme_color: '#11241E',
    orientation: 'portrait-primary',
    icons: [
      {
        src: '/icons/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
        purpose: 'any',
      },
    ],
  };
}
