'use client';

import { useState, useTransition } from 'react';
import { getTrendingVideosAction } from '@/app/actions';
import { SectionError } from '@/components/section-error';
import { VideoGrid } from '@/components/video-grid';
import { useLanguage } from '@/context/language-provider';
import type { Video } from '@/lib/types';

export type TrendingLoadState = { status: 'success'; videos: Video[] } | { status: 'error' };

export function TrendingSection({ initialState }: { initialState: TrendingLoadState }) {
  const [state, setState] = useState(initialState);
  const [pending, startTransition] = useTransition();
  const { t } = useLanguage();

  const retry = () => startTransition(async () => {
    try {
      const result = await getTrendingVideosAction();
      setState({ status: 'success', videos: result.videos });
    } catch {
      setState({ status: 'error' });
    }
  });

  return (
    <section className="my-12" aria-labelledby="trending-heading">
      <h2 id="trending-heading" className="text-3xl font-headline font-bold mb-6">{t.home.trendingTitle}</h2>
      {pending ? <VideoGrid videos={[]} isLoading /> : state.status === 'error' ? (
        <SectionError message={t.errors.trendingFailed} onRetry={retry} />
      ) : state.videos.length === 0 ? (
        <p className="text-muted-foreground">{t.home.noTrending}</p>
      ) : (
        <VideoGrid videos={state.videos} />
      )}
    </section>
  );
}
