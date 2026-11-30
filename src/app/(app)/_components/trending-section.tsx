'use client';

import { useState, useTransition } from 'react';
import { getHomeVideosAction } from '@/app/actions';
import { SectionError } from '@/components/section-error';
import { EmptyVideoState, VideoGrid } from '@/components/video-grid';
import { useLanguage } from '@/context/language-provider';
import type { HomeVideos } from '@/lib/api-server';

export function TrendingSection({ initialState, page }: { initialState: HomeVideos; page: number }) {
  const [state, setState] = useState(initialState);
  const [pending, startTransition] = useTransition();
  const { t } = useLanguage();

  const retry = () => startTransition(async () => {
    try {
      setState(await getHomeVideosAction(page));
    } catch {
      setState(current => ({ ...current, trendingFailed: true, latestFailed: true }));
    }
  });

  return (
    <>
      {pending ? <VideoGrid videos={[]} isLoading /> : (
        <>
          {(state.trendingFailed || state.latestFailed) && (
            <SectionError message={state.latestFailed ? t.errors.requestFailed : t.errors.trendingFailed} onRetry={retry} />
          )}
          {state.videos.length > 0
            ? <VideoGrid videos={state.videos} />
            : !state.trendingFailed && !state.latestFailed && <EmptyVideoState />}
        </>
      )}
    </>
  );
}
