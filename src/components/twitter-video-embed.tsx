'use client';

import React, { useEffect, useRef, memo } from 'react';
import { Skeleton } from './ui/skeleton';

interface TwitterVideoEmbedProps {
  tweetId: string;
}

const TwitterVideoEmbed: React.FC<TwitterVideoEmbedProps> = ({ tweetId }) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const loadWidget = () => {
      if (containerRef.current && (window as any).twttr?.widgets) {
        // Clear previous content to avoid duplicate embeds
        const existingIframe = containerRef.current.querySelector('iframe');
        if (existingIframe) {
          return; // Already loaded
        }

        (window as any).twttr.widgets.load(containerRef.current);
      }
    };

    // Add a small delay to ensure DOM is ready
    const timer = setTimeout(loadWidget, 100);

    return () => clearTimeout(timer);
  }, [tweetId]);

  return (
    <div 
      ref={containerRef}
      key={tweetId} 
      className="w-full min-h-[250px] flex items-center justify-center bg-black rounded-t-lg"
    >
      <blockquote className="twitter-tweet" data-media-max-width="560">
        <a href={`https://twitter.com/x/status/${tweetId}`}></a>
      </blockquote>
    </div>
  );
};

export const TwitterVideoEmbedMemo = memo(TwitterVideoEmbed);


export function VideoSkeleton() {
    return (
        <div className="w-full animate-in fade-in duration-500">
            <div className="relative overflow-hidden rounded-lg bg-muted">
                <Skeleton className="w-full aspect-video rounded-lg" />
                <div className="absolute inset-0 -translate-x-full animate-[shimmer_2s_infinite] bg-gradient-to-r from-transparent via-white/10 to-transparent" />
            </div>
            <div className="mt-4 space-y-3">
                <div className="relative overflow-hidden rounded">
                    <Skeleton className="h-5 w-3/4" />
                    <div className="absolute inset-0 -translate-x-full animate-[shimmer_2s_infinite] bg-gradient-to-r from-transparent via-white/10 to-transparent" />
                </div>
                <div className="relative overflow-hidden rounded">
                    <Skeleton className="h-4 w-1/2" />
                    <div className="absolute inset-0 -translate-x-full animate-[shimmer_2s_infinite] bg-gradient-to-r from-transparent via-white/10 to-transparent" />
                </div>
            </div>
        </div>
    )
}
