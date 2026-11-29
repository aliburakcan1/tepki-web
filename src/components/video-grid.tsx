'use client';

import type { Video } from "@/lib/types";
import { VideoCard } from "./video-card";
import { VideoSkeleton } from "./twitter-video-embed";
import { useLanguage } from "@/context/language-provider";

export function EmptyVideoState({ suggestSearch = false }: { suggestSearch?: boolean }) {
    const { t } = useLanguage();
    return (
        <div className="text-center py-16 animate-in fade-in duration-500">
            <p className="text-xl text-muted-foreground">{t.videoGrid.noVideos}</p>
            {suggestSearch && <p className="text-sm text-muted-foreground mt-2">{t.videoGrid.tryDifferent}</p>}
        </div>
    );
}

export function VideoGrid({ videos, isLoading }: { videos: Video[], isLoading?: boolean }) {
    if(isLoading) {
        return (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {Array.from({ length: 12 }).map((_, i) => (
                    <VideoSkeleton key={i} />
                ))}
            </div>
        )
    }

    if (videos.length === 0) {
        return <EmptyVideoState suggestSearch />;
    }

    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 animate-in fade-in duration-500">
            {videos.map((video, i) => (
                <div 
                    key={video.id} 
                    className="animate-in fade-in-0 slide-in-from-bottom-4"
                    style={{ animationDelay: `${i * 50}ms`, animationDuration: '500ms' }}
                >
                    <VideoCard video={video} position={i} />
                </div>
            ))}
        </div>
    );
}
