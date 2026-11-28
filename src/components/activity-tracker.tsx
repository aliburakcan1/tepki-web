'use client'

import { useEffect, useRef } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { getCookie, setCookie } from '@/lib/utils';
import { logUserActivityAction, logClickAction } from '@/app/actions';
import { useAuth } from '@/context/auth-provider';
import { claimFirstPageViewAttribution, getTrafficAttribution } from '@/lib/traffic-attribution';

const USER_ID_COOKIE = 'tepki_user_id';
const ANONYMOUS_USER_ID_COOKIE_DAYS = 30;

export function ActivityTracker() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { user, loading } = useAuth();
  const lastAuthenticatedUserRef = useRef<string | null>(null);
  const attributionCapturedRef = useRef(false);

  useEffect(() => {
    // Wait for auth to resolve so a logged-in user's session cookie isn't rotated as anonymous
    if (loading) return;
    const currentUserId = user?.uid ?? null;
    const previousUserId = lastAuthenticatedUserRef.current;
    let sessionId = getCookie(USER_ID_COOKIE);

    if (currentUserId) {
      if (sessionId !== currentUserId) {
        try {
          setCookie(USER_ID_COOKIE, currentUserId, 365);
          sessionId = currentUserId;
        } catch (error) {
          return;
        }
      }
    } else {
      const shouldRotate = !sessionId || (previousUserId !== null && sessionId === previousUserId);
      try {
        if (shouldRotate) {
          sessionId = crypto.randomUUID();
        }
        if (sessionId) {
          setCookie(USER_ID_COOKIE, sessionId, ANONYMOUS_USER_ID_COOKIE_DAYS);
        }
      } catch (error) {
        return;
      }
    }

    if (!sessionId) {
      return;
    }

    lastAuthenticatedUserRef.current = currentUserId;

    // Log activity after the page has fully loaded and browser is idle
    const scheduleLogging = () => {
      const activity = {
        userId: user?.uid || sessionId,
        isLoggedIn: !!user,
        path: pathname,
        query: searchParams.toString(),
        timestamp: new Date().toISOString(),
      };

      logUserActivityAction(activity);
      
      // Also log as a page view click event
      let metadata: Record<string, string> | undefined;
      if (!attributionCapturedRef.current) {
        attributionCapturedRef.current = true;
        if (claimFirstPageViewAttribution()) {
          const attribution = getTrafficAttribution(document.referrer, window.location.search);
          if (Object.keys(attribution).length > 0) metadata = attribution;
        }
      }
      logClickAction({
        event_type: 'page_view',
        session_id: sessionId,
        page: pathname,
        query: searchParams.get('q') || searchParams.get('query') || undefined,
        metadata,
        timestamp: new Date().toISOString(),
      });
    };

    // Wait for page to be fully loaded, then log when browser is idle
    if (typeof window !== 'undefined') {
      if (document.readyState === 'complete') {
        // Page already loaded, schedule for idle time
        const idleCallbackId = 'requestIdleCallback' in window
          ? requestIdleCallback(scheduleLogging)
          : setTimeout(scheduleLogging, 100);
        
        return () => {
          if (typeof idleCallbackId === 'number') {
            'cancelIdleCallback' in window
              ? cancelIdleCallback(idleCallbackId)
              : clearTimeout(idleCallbackId);
          }
        };
      } else {
        // Wait for page to fully load
        const handleLoad = () => {
          const idleCallbackId = 'requestIdleCallback' in window
            ? requestIdleCallback(scheduleLogging)
            : setTimeout(scheduleLogging, 100);
        };
        window.addEventListener('load', handleLoad);
        return () => window.removeEventListener('load', handleLoad);
      }
    }
  }, [pathname, searchParams, user, loading]);

  return null;
}
