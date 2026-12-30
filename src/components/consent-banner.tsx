'use client';

import { useState, useSyncExternalStore } from 'react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/context/auth-provider';
import { useLanguage } from '@/context/language-provider';
import { CONSENT_COOKIE, analyticsConsentRequired } from '@/lib/analytics-identity';
import { setAnalyticsConsent, syncAnalyticsIdentity } from '@/lib/analytics';
import { getCookie } from '@/lib/utils';
import Link from 'next/link';

const COPY = {
  tr: {
    text: 'Siteyi nasıl kullandığınızı anlamak için birinci taraf analitik çerezleri kullanmak istiyoruz.',
    accept: 'Kabul et',
    reject: 'Reddet',
    more: 'Ayrıntılar',
  },
  en: {
    text: 'We would like to use first-party analytics cookies to understand how the site is used.',
    accept: 'Accept',
    reject: 'Decline',
    more: 'Details',
  },
} as const;

const noopSubscribe = () => () => {};

// Rendered only when NEXT_PUBLIC_ANALYTICS_CONSENT_REQUIRED=true (off by default).
export function ConsentBanner() {
  const { language } = useLanguage();
  const { user, isAdmin } = useAuth();
  const [dismissed, setDismissed] = useState(false);
  const undecided = useSyncExternalStore(
    noopSubscribe,
    () => analyticsConsentRequired() && getCookie(CONSENT_COOKIE) === null,
    () => false,
  );

  if (!undecided || dismissed) return null;
  const copy = COPY[language === 'en' ? 'en' : 'tr'];
  const choose = (granted: boolean) => {
    setAnalyticsConsent(granted);
    syncAnalyticsIdentity(user?.uid ?? null, isAdmin);
    setDismissed(true);
  };

  return (
    <div role="region" aria-label={copy.more} className="fixed inset-x-0 bottom-0 z-50 border-t bg-background/95 p-4 shadow-lg backdrop-blur">
      <div className="mx-auto flex max-w-4xl flex-col gap-3 sm:flex-row sm:items-center">
        <p className="flex-1 text-sm">
          {copy.text}{' '}
          <Link href="/privacy" className="underline underline-offset-4">{copy.more}</Link>
        </p>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => choose(false)}>{copy.reject}</Button>
          <Button size="sm" onClick={() => choose(true)}>{copy.accept}</Button>
        </div>
      </div>
    </div>
  );
}
