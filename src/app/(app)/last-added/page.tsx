import { VideoGrid } from "@/components/video-grid";
import { VideoCard } from "@/components/video-card";
import { VideoSkeleton } from "@/components/twitter-video-embed";
import { getLastAddedVideos } from "@/lib/api-server";
import { Suspense, cache } from "react";
import { LastAddedPageContent } from "../_components/last-added-page-content";

export const revalidate = 300; // Revalidate every 5 minutes

// Cache the fetch to avoid multiple calls
const getCachedLastAddedVideos = cache(async () => {
    return await getLastAddedVideos();
});

// Helper for staggered delay
function delay(ms: number) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// Individual streaming video slot
async function StreamingVideoSlot({ index }: { index: number }) {
    // Staggered delay for one-by-one effect
    if (index > 0) {
        await delay(index * 40);
    }
    
    const { videos } = await getCachedLastAddedVideos();
    const video = videos[index];
    
    if (!video) return null;
    
    return (
        <div 
            className="animate-in fade-in-0 slide-in-from-bottom-4"
            style={{ animationDuration: '400ms' }}
        >
            <VideoCard video={video} position={index} />
        </div>
    );
}

// Streaming grid container
async function StreamingLastAddedGrid() {
    const { videos } = await getCachedLastAddedVideos();
    
    if (videos.length === 0) {
        return (
            <div className="text-center py-16 animate-in fade-in duration-500">
                <p className="text-xl text-muted-foreground">No videos found</p>
            </div>
        );
    }
    
    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {videos.map((video, index) => (
                <Suspense key={video.id} fallback={<VideoSkeleton />}>
                    <StreamingVideoSlot index={index} />
                </Suspense>
            ))}
        </div>
    );
}

export default async function LastAddedPage() {
    return (
        <LastAddedPageContent>
            <Suspense fallback={<VideoGrid isLoading={true} videos={[]} />}>
                <StreamingLastAddedGrid />
            </Suspense>
        </LastAddedPageContent>
    );
}
