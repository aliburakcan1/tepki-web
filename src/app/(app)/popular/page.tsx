import { getPopularVideos } from "@/lib/api-server";
import { Suspense, cache } from "react";
import { VideoGrid } from "@/components/video-grid";
import { VideoCard } from "@/components/video-card";
import { VideoSkeleton } from "@/components/twitter-video-embed";
import { PopularPageContent } from "../_components/popular-page-content";
import PopularClient from "../_components/popular-client";
import type { Metadata } from "next";

export const revalidate = 3600; // Revalidate every hour

export const metadata: Metadata = {
    title: "Popüler tepki videoları",
    description: "Tepki'de son dönemin popüler ve trend tepki videolarını keşfet.",
    alternates: { canonical: "/popular" },
    openGraph: {
        type: "website",
        title: "Popüler tepki videoları",
        description: "Tepki'de son dönemin popüler ve trend tepki videolarını keşfet.",
    },
    twitter: {
        card: "summary",
        title: "Popüler tepki videoları",
        description: "Tepki'de son dönemin popüler ve trend tepki videolarını keşfet.",
    },
};

// Cache the fetch
const getCachedPopularVideos = cache(async (days: number, limit: number) => {
    return await getPopularVideos(days, limit);
});

// Helper for staggered delay
function delay(ms: number) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// Individual streaming video slot
async function StreamingVideoSlot({ days, limit, index }: { days: number; limit: number; index: number }) {
    if (index > 0) {
        await delay(index * 40);
    }
    
    const videos = await getCachedPopularVideos(days, limit);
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

// Initial streaming grid for server-side render
async function StreamingPopularGrid({ days, limit }: { days: number; limit: number }) {
    const videos = await getCachedPopularVideos(days, limit);
    
    if (videos.length === 0) {
        return (
            <div className="text-center py-16 animate-in fade-in duration-500">
                <p className="text-xl text-muted-foreground">No popular videos found</p>
            </div>
        );
    }
    
    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {videos.map((video, index) => (
                <Suspense key={video.id} fallback={<VideoSkeleton />}>
                    <StreamingVideoSlot days={days} limit={limit} index={index} />
                </Suspense>
            ))}
        </div>
    );
}

export default async function PopularPage() {
    const initialVideos = await getPopularVideos(7, 12);
    
    return (
        <PopularPageContent>
            <PopularClient initialVideos={initialVideos} />
        </PopularPageContent>
    );
}
