'use client'

import { useEffect, useRef } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { getCookie, setCookie } from '@/lib/utils';
import { logUserActivityAction, logClickAction } from '@/app/actions';
import { useAuth } from '@/context/auth-provider';

const USER_ID_COOKIE = 'tepki_user_id';

export function ActivityTracker() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const lastAuthenticatedUserRef = useRef<string | null>(null);

  useEffect(() => {
    const currentUserId = user?.uid ?? null;
    const previousUserId = lastAuthenticatedUserRef.current;
    let sessionId = getCookie(USER_ID_COOKIE);

    if (currentUserId) {
      if (sessionId !== currentUserId) {
        try {
          setCookie(USER_ID_COOKIE, currentUserId, 365);
          sessionId = currentUserId;
        } catch (error) {
          console.error('Could not persist authenticated session.', error);
          return;
        }
      }
    } else {
      const shouldRotate = !sessionId || (previousUserId !== null && sessionId === previousUserId);
      if (shouldRotate) {
        try {
          sessionId = crypto.randomUUID();
          setCookie(USER_ID_COOKIE, sessionId);
        } catch (error) {
          console.error('Could not generate anonymous session ID.', error);
          return;
        }
      }
    }

    if (!sessionId) {
      console.error('Session ID unavailable for tracking.');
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
      logClickAction({
        event_type: 'page_view',
        session_id: sessionId,
        page: pathname,
        query: searchParams.get('q') || searchParams.get('query') || undefined,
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
  }, [pathname, searchParams, user]);

  return null;
}
