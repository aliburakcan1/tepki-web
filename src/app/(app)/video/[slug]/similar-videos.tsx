'use client';

import { VideoCard } from "@/components/video-card";
import { useLanguage } from "@/context/language-provider";
import type { Video } from "@/lib/types";
import { SearchFallbackNotice } from "../../_components/search-fallback-notice";

interface SimilarVideosProps {
    videos: Video[];
    fallbackUsed: boolean;
}

export function SimilarVideos({ videos, fallbackUsed }: SimilarVideosProps) {
    const { t } = useLanguage();

    if (videos.length === 0) {
        return <SearchFallbackNotice fallbackUsed={fallbackUsed} />;
    }

    return (
        <div className="mt-12">
            <SearchFallbackNotice fallbackUsed={fallbackUsed} />
            <h2 className="font-headline text-xl md:text-2xl font-bold mb-6">
                {t.videoDetail?.similarVideos || 'Similar Videos'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {videos.map((video, index) => (
                    <VideoCard key={video.tweet_id} video={video} position={index} />
                ))}
            </div>
        </div>
    );
}
