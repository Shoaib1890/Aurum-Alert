import type { Metadata, Viewport } from 'next';
import {
  Space_Grotesk,
  Inter,
  JetBrains_Mono,
} from 'next/font/google';
import './globals.css';

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  display: 'swap',
  variable: '--font-display',
});

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
  variable: '--font-sans',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
  variable: '--font-mono',
});

export const viewport: Viewport = {
  themeColor: '#11241E',
  width: 'device-width',
  initialScale: 1,
};

export const metadata: Metadata = {
  title: 'Aurum Alert | Real-Time Indian Bullion Desk',
  description:
    'Live India gold (24K, 22K per 10g) and fine silver (1kg) spot workspace with 3D WebGL inspection, India retail bill estimator, personal vault P&L, live bullion news, and exact 07:00 AM IST Telegram broadcasts.',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Aurum Alert',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${spaceGrotesk.variable} ${inter.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen text-pine-950 antialiased font-sans selection:bg-jade-100 selection:text-pine-950">
        {children}
      </body>
    </html>
  );
}
