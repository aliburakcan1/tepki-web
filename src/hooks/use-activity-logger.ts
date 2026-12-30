'use client';

import { useCallback } from 'react';
import { currentQuery, track } from '@/lib/analytics';
import type { ClickEventType, ClickEventMetadata } from '@/lib/types';

function actionFor(eventType: ClickEventType, metadata?: ClickEventMetadata): string {
  switch (eventType) {
    case 'video_card_click':
    case 'video_click':
      return metadata?.search_id ? 'search_result_click' : 'video_click';
    case 'favorite_click':
      return metadata?.action === 'remove' ? 'unfavorite' : 'favorite';
    case 'share_click':
      return 'share';
    case 'download_click':
      return 'download';
    default:
      return eventType;
  }
}

export function useActivityLogger() {
  const logClick = useCallback((
    eventType: ClickEventType,
    tweetId?: string,
    metadata?: ClickEventMetadata
  ) => {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars -- `action` is folded into the event name.
    const { position, source, search_id: searchId, query, action: _action, ...props } = metadata ?? {};
    track(actionFor(eventType, metadata), {
      tweet_id: tweetId,
      position: typeof position === 'number' ? position : undefined,
      source: typeof source === 'string' ? source : undefined,
      search_id: typeof searchId === 'string' ? searchId : undefined,
      query: typeof query === 'string' ? query : currentQuery(),
      props,
    });
  }, []);

  return { logClick };
}
