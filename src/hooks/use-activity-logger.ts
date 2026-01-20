'use client';

import { useCallback } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { getCookie } from '@/lib/utils';
import { logClickAction } from '@/app/actions';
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
    logClickAction(payload).catch((error) => {
      console.error('Failed to log activity:', error);
    });
  }, [pathname, searchParams]);

  return { logClick };
}
