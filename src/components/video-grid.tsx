import type { Video } from "@/lib/types";
import { VideoCard } from "./video-card";
import { VideoSkeleton } from "./twitter-video-embed";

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
        return <p className="text-center text-muted-foreground col-span-full">No videos found.</p>;
    }

    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {videos.map(video => (
                <VideoCard key={video.id} video={video} />
            ))}
        </div>
    );
}
