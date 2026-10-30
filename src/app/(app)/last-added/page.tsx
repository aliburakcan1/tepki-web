import { VideoGrid } from "@/components/video-grid";
import { VideoCard } from "@/components/video-card";
import { VideoSkeleton } from "@/components/twitter-video-embed";
import { getLastAddedVideos } from "@/lib/api-server";
import { Suspense, cache } from "react";
import { LastAddedPageContent } from "../_components/last-added-page-content";
import { Pagination } from "@/components/pagination";
import type { Metadata } from "next";

export const revalidate = 300; // Revalidate every 5 minutes

export const metadata: Metadata = {
    title: "Son eklenen tepki videoları",
    description: "Tepki arşivine en son eklenen videolara göz at.",
    alternates: { canonical: "/last-added" },
    openGraph: {
        type: "website",
        title: "Son eklenen tepki videoları",
        description: "Tepki arşivine en son eklenen videolara göz at.",
    },
    twitter: {
        card: "summary",
        title: "Son eklenen tepki videoları",
        description: "Tepki arşivine en son eklenen videolara göz at.",
    },
};

// Cache the fetch to avoid multiple calls
const getCachedLastAddedVideos = cache(async (page: number) => {
    return await getLastAddedVideos(page);
});

// Helper for staggered delay
function delay(ms: number) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// Individual streaming video slot
async function StreamingVideoSlot({ index, page }: { index: number; page: number }) {
    // Staggered delay for one-by-one effect
    if (index > 0) {
        await delay(index * 40);
    }
    
    const { videos } = await getCachedLastAddedVideos(page);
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
async function StreamingLastAddedGrid({ page }: { page: number }) {
    const { videos } = await getCachedLastAddedVideos(page);
    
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
                    <StreamingVideoSlot index={index} page={page} />
                </Suspense>
            ))}
        </div>
    );
}

async function LastAddedPagination({ page }: { page: number }) {
    const { hasMore } = await getCachedLastAddedVideos(page);
    return <Pagination currentPage={page} hasMore={hasMore} />;
}

export default async function LastAddedPage({ searchParams }: {
    searchParams: Promise<{ page?: string }>;
}) {
    const params = await searchParams;
    const requestedPage = Number(params.page);
    const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
    return (
        <LastAddedPageContent>
            <Suspense key={page} fallback={<VideoGrid isLoading={true} videos={[]} />}>
                <StreamingLastAddedGrid page={page} />
                <LastAddedPagination page={page} />
            </Suspense>
        </LastAddedPageContent>
    );
}
