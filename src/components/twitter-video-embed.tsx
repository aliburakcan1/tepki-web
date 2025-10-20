'use client';

import React, { useEffect, memo } from 'react';
import { Skeleton } from './ui/skeleton';

interface TwitterVideoEmbedProps {
  tweetId: string;
}

const TwitterVideoEmbed: React.FC<TwitterVideoEmbedProps> = ({ tweetId }) => {
  useEffect(() => {
    if ((window as any).twttr) {
      (window as any).twttr.widgets.load();
    }
  }, [tweetId]);

  return (
    <div key={tweetId} className="w-full min-h-[250px] flex items-center justify-center bg-black rounded-t-lg">
      <blockquote className="twitter-tweet" data-media-max-width="560">
        <a href={`https://twitter.com/x/status/${tweetId}`}></a>
      </blockquote>
    </div>
  );
};

export const TwitterVideoEmbedMemo = memo(TwitterVideoEmbed);


export function VideoSkeleton() {
    return (
        <div className="w-full">
            <Skeleton className="w-full aspect-video rounded-lg" />
            <div className="mt-4 space-y-2">
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
            </div>
        </div>
    )
}
