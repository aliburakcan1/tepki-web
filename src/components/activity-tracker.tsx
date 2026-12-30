'use client'

import { useEffect, useRef } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { useAuth } from '@/context/auth-provider';
import { syncAnalyticsIdentity, track, type TrackFields } from '@/lib/analytics';
import { claimFirstPageViewAttribution, getTrafficAttribution } from '@/lib/traffic-attribution';

export function ActivityTracker() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { user, loading, isAdmin } = useAuth();
  const attributionCapturedRef = useRef(false);
  const lastViewRef = useRef<string | null>(null);

  useEffect(() => {
    if (!loading) syncAnalyticsIdentity(user?.uid ?? null, isAdmin);
  }, [user, loading, isAdmin]);

  useEffect(() => {
    // Wait for auth so the page view carries the signed-in user's id.
    if (loading) return;
    const query = searchParams.get('q') || searchParams.get('query') || undefined;

    const view = `${pathname}?${searchParams}`;

    const logPageView = () => {
      // `loading` flips on every Firebase token refresh; that is not a new page view.
      if (lastViewRef.current === view) return;
      lastViewRef.current = view;
      const fields: TrackFields = { query };
      if (!attributionCapturedRef.current) {
        attributionCapturedRef.current = true;
        if (claimFirstPageViewAttribution()) {
          const { referrer, ...utm } = getTrafficAttribution(document.referrer, window.location.search);
          Object.assign(fields, utm, referrer ? { referrer_host: referrer } : {});
        }
      }
      track('page_view', fields);
    };

    // Log once the page has loaded and the browser is idle.
    let idleId: number | undefined;
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    const schedule = () => {
      if ('requestIdleCallback' in window) idleId = requestIdleCallback(logPageView);
      else timeoutId = setTimeout(logPageView, 100);
    };
    if (document.readyState === 'complete') schedule();
    else window.addEventListener('load', schedule, { once: true });
    return () => {
      window.removeEventListener('load', schedule);
      if (idleId !== undefined) cancelIdleCallback(idleId);
      if (timeoutId !== undefined) clearTimeout(timeoutId);
    };
  }, [pathname, searchParams, loading]);

  return null;
}
