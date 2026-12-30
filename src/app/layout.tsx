import type { Metadata } from 'next';
import Script from 'next/script';
import { Suspense } from 'react';
import './globals.css';
import { AuthProvider } from '@/context/auth-provider';
import { LanguageProvider } from '@/context/language-provider';
import { Toaster } from '@/components/ui/toaster';
import { cn } from '@/lib/utils';
import { ActivityTracker } from '@/components/activity-tracker';
import { ConsentBanner } from '@/components/consent-banner';
import { Inter, Space_Grotesk } from 'next/font/google';

const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-body',
});

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-headline',
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://tepki.social'),
  title: {
    default: 'Tepki — Tepki videolarını keşfet',
    template: '%s | Tepki',
  },
  description: 'Tepki videolarını keşfet, ara ve paylaş.',
  other: {
    'google-adsense-account': 'ca-pub-6468832329402098',
  },
  openGraph: {
    type: 'website',
    locale: 'tr_TR',
    siteName: 'Tepki',
    title: 'Tepki — Tepki videolarını keşfet',
    description: 'Tepki videolarını keşfet, ara ve paylaş.',
  },
  twitter: {
    card: 'summary',
    title: 'Tepki — Tepki videolarını keşfet',
    description: 'Tepki videolarını keşfet, ara ve paylaş.',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="tr" suppressHydrationWarning>
      <head />
      <Script
        async
        src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-6468832329402098"
        crossOrigin="anonymous"
        strategy="beforeInteractive"
      />
      <body className={cn(inter.variable, spaceGrotesk.variable, 'font-body antialiased min-h-screen flex flex-col')}>
        <AuthProvider>
          <LanguageProvider>
            <Suspense fallback={null}>
              <ActivityTracker />
            </Suspense>
            {children}
            <Toaster />
            <ConsentBanner />
          </LanguageProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
