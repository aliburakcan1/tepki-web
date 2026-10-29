import type { Metadata } from 'next';
import { Suspense } from 'react';
import './globals.css';
import { AuthProvider } from '@/context/auth-provider';
import { LanguageProvider } from '@/context/language-provider';
import { Toaster } from '@/components/ui/toaster';
import { cn } from '@/lib/utils';
import { ActivityTracker } from '@/components/activity-tracker';
import Script from 'next/script';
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
  title: 'Tepki',
  description: 'Explore and discover videos.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head />
      <body className={cn(inter.variable, spaceGrotesk.variable, 'font-body antialiased min-h-screen flex flex-col')}>
        <AuthProvider>
          <LanguageProvider>
            <Suspense fallback={null}>
              <ActivityTracker />
            </Suspense>
            {children}
            <Toaster />
          </LanguageProvider>
        </AuthProvider>
        <Script src="https://platform.twitter.com/widgets.js" strategy="afterInteractive" />
      </body>
    </html>
  );
}
