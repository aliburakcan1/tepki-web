import { Pagination } from "@/components/pagination";
import { EmptyVideoState, VideoGrid } from "@/components/video-grid";
import { VideoCard } from "@/components/video-card";
import { VideoSkeleton } from "@/components/twitter-video-embed";
import { getLastAddedVideos, getTrendingVideos, searchVideos } from "@/lib/api-server";
import { Suspense, cache } from "react";
import { HomeContent } from "./_components/home-content";
import { SearchFallbackNotice } from "./_components/search-fallback-notice";
import { TrendingSection, type TrendingLoadState } from "./_components/trending-section";
import type { Metadata } from "next";
import { parseSearchSort, type SearchSort } from "@/lib/search-sort";

export const revalidate = 60; // Revalidate every 60 seconds

export const metadata: Metadata = {
    title: "Tepki videolarını keşfet",
    description: "Türkçe tepki videolarını ara, keşfet ve paylaş.",
    alternates: {
        canonical: "/",
    },
    openGraph: {
        type: "website",
        title: "Tepki videolarını keşfet",
        description: "Türkçe tepki videolarını ara, keşfet ve paylaş.",
    },
    twitter: {
        card: "summary",
        title: "Tepki videolarını keşfet",
        description: "Türkçe tepki videolarını ara, keşfet ve paylaş.",
    },
};

// Cache the search/fetch to avoid multiple calls
const getCachedVideos = cache(async (query: string, page: number, sort: SearchSort) => {
    if (query) {
        return await searchVideos(query, page, 12, sort);
    } else {
        return { ...await getLastAddedVideos(page), candidate_limit: null };
    }
});

// Individual streaming video slot - uses CSS animation-delay for staggered effect
async function StreamingVideoSlot({
    query,
    page,
    sort,
    index
}: {
    query: string;
    page: number;
    sort: SearchSort;
    index: number;
}) {
    const { videos } = await getCachedVideos(query, page, sort);
    const video = videos[index];

    if (!video) return null;

    return (
        <div
            className="animate-in fade-in-0 slide-in-from-bottom-4"
            style={{ animationDuration: '400ms', animationDelay: `${index * 40}ms` }}
        >
            <VideoCard video={video} position={index} />
        </div>
    );
}

// Pagination component that streams after videos
async function StreamingPagination({ query, page, sort }: { query: string; page: number; sort: SearchSort }) {
    if (!query) {
        return null;
    }

    const { videos, hasMore } = await getCachedVideos(query, page, sort);

    if (videos.length === 0 && page === 1) {
        return <EmptyVideoState suggestSearch />;
    }

    if (hasMore || page > 1) {
        return <Pagination hasMore={hasMore} currentPage={page} />;
    }

    return null;
}

async function StreamingSearchFallbackNotice({ query, page, sort }: { query: string; page: number; sort: SearchSort }) {
    if (!query) {
        return null;
    }

    const results = await getCachedVideos(query, page, sort);
    const fallbackUsed = 'fallback_used' in results && results.fallback_used === true;
    return <SearchFallbackNotice fallbackUsed={fallbackUsed} candidateLimit={results.candidate_limit} />;
}

// Grid container with streaming slots
async function StreamingVideoGrid({ query, page, sort }: { query: string; page: number; sort: SearchSort }) {
    const { videos } = await getCachedVideos(query, page, sort);

    if (videos.length === 0) {
        return query ? null : <EmptyVideoState />;
    }

    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {videos.map((video, index) => (
                <Suspense key={video.id} fallback={<VideoSkeleton />}>
                    <StreamingVideoSlot query={query} page={page} sort={sort} index={index} />
                </Suspense>
            ))}
        </div>
    );
}

async function TrendingSlot() {
    let state: TrendingLoadState;
    try {
        state = { status: 'success', videos: (await getTrendingVideos(12)).videos };
    } catch {
        state = { status: 'error' };
    }
    return <TrendingSection initialState={state} />;
}

export default async function HomePage({ searchParams }: {
    searchParams?: Promise<{
        query?: string;
        page?: string;
        sort?: string;
    }>;
}) {
    const params = await searchParams;
    const query = params?.query || '';
    const page = Number(params?.page) || 1;
    const sort = parseSearchSort(params?.sort);
    const trending = query ? null : <Suspense fallback={null}><TrendingSlot /></Suspense>;

    return (
        <HomeContent query={query} trending={trending}>
            <Suspense fallback={null}>
                <StreamingSearchFallbackNotice query={query} page={page} sort={sort} />
            </Suspense>
            <Suspense key={`${query}-${page}-${sort}`} fallback={
                <div className="space-y-8 animate-in fade-in duration-300">
                    <VideoGrid isLoading={true} videos={[]} />
                </div>
            }>
                <StreamingVideoGrid query={query} page={page} sort={sort} />
            </Suspense>
            <Suspense fallback={null}>
                <StreamingPagination query={query} page={page} sort={sort} />
            </Suspense>
        </HomeContent>
    );
}
