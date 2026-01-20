'use client';

import { useCallback } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { getCookie } from '@/lib/utils';
import type { ClickEventType, ClickEventMetadata } from '@/lib/types';

const USER_ID_COOKIE = 'tepki_user_id';

export function useActivityLogger() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const logClick = useCallback((
    eventType: ClickEventType,
    tweetId?: string,
    metadata?: ClickEventMetadata
  ) => {
    const sessionId = getCookie(USER_ID_COOKIE);
    
    if (!sessionId) {
      console.warn('Session ID not available for activity logging');
      return;
    }

    const query = searchParams.get('q') || searchParams.get('query') || undefined;

    const payload = {
      event_type: eventType,
      tweet_id: tweetId,
      session_id: sessionId,
      page: pathname,
      query,
      metadata,
      timestamp: new Date().toISOString(),
    };

    // Fire and forget - don't block UI interactions
    // Use fetch with keepalive to ensure the request completes even if navigation happens
    fetch('/api/log/click', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      keepalive: true, // Ensures request continues even after page unload
    }).catch((error) => {
      console.error('Failed to log activity:', error);
    });
  }, [pathname, searchParams]);

  return { logClick };
}
