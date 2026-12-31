import { Pagination } from "@/components/pagination";
import { EmptyVideoState, VideoGrid } from "@/components/video-grid";
import { VideoCard } from "@/components/video-card";
import { VideoSkeleton } from "@/components/twitter-video-embed";
import { getHomeVideos, searchVideos } from "@/lib/api-server";
import { Suspense, cache } from "react";
import { HomeContent } from "./_components/home-content";
import { SearchFallbackNotice } from "./_components/search-fallback-notice";
import { TrendingSection } from "./_components/trending-section";
import type { Metadata } from "next";
import { parseSearchSort, type SearchSort } from "@/lib/search-sort";
import { InvalidSearchFilters, readSearchFilters, writeSearchFilters, type SearchFilters } from "@/lib/search-filters";
import { FilteredEmptyState } from "./_components/search-filters";
import { MemberSearchResults } from "./_components/member-search-results";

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
const getCachedVideos = cache(async (query: string, page: number, sort: SearchSort, filterKey: string) => {
    const filters = readSearchFilters(new URLSearchParams(filterKey));
    return await searchVideos(query, page, 12, sort, filters);
});

type SearchRequestProps = { query: string; page: number; sort: SearchSort; filterKey: string };

// Individual streaming video slot - uses CSS animation-delay for staggered effect
async function StreamingVideoSlot({
    query,
    page,
    sort,
    filterKey,
    index
}: {
    query: string;
    page: number;
    sort: SearchSort;
    filterKey: string;
    index: number;
}) {
    const { videos, search_id: searchId } = await getCachedVideos(query, page, sort, filterKey);
    const video = videos[index];

    if (!video) return null;

    return (
        <div
            className="animate-in fade-in-0 slide-in-from-bottom-4"
            style={{ animationDuration: '400ms', animationDelay: `${index * 40}ms` }}
        >
            <VideoCard video={video} position={index} searchId={searchId} />
        </div>
    );
}

// Pagination component that streams after videos
async function StreamingPagination({ query, page, sort, filterKey }: SearchRequestProps) {
    if (!query && !filterKey) {
        return null;
    }

    const { videos, hasMore } = await getCachedVideos(query, page, sort, filterKey);

    if (videos.length === 0 && filterKey) {
        return <><FilteredEmptyState />{page > 1 && <Pagination hasMore={false} currentPage={page} />}</>;
    }

    if (videos.length === 0 && page === 1) {
        return <EmptyVideoState suggestSearch />;
    }

    if (hasMore || page > 1) {
        return <Pagination hasMore={hasMore} currentPage={page} />;
    }

    return null;
}

async function StreamingSearchFallbackNotice({ query, page, sort, filterKey }: SearchRequestProps) {
    if (!query && !filterKey) {
        return null;
    }

    const results = await getCachedVideos(query, page, sort, filterKey);
    const fallbackUsed = 'fallback_used' in results && results.fallback_used === true;
    return <SearchFallbackNotice fallbackUsed={fallbackUsed} />;
}

// Grid container with streaming slots
async function StreamingVideoGrid({ query, page, sort, filterKey }: SearchRequestProps) {
    const { videos } = await getCachedVideos(query, page, sort, filterKey);

    if (videos.length === 0) {
        return query || filterKey ? null : <EmptyVideoState />;
    }

    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {videos.map((video, index) => (
                <div key={video.id} data-video-id={video.tweet_id} className="grid">
                    <Suspense fallback={<VideoSkeleton />}>
                        <StreamingVideoSlot query={query} page={page} sort={sort} filterKey={filterKey} index={index} />
                    </Suspense>
                </div>
            ))}
        </div>
    );
}

async function TrendingSlot({ page }: { page: number }) {
    return <TrendingSection initialState={await getHomeVideos(page)} page={page} />;
}

export default async function HomePage({ searchParams }: {
    searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
    const params = await searchParams;
    const urlParams = new URLSearchParams();
    for (const [key, value] of Object.entries(params ?? {})) {
        for (const item of Array.isArray(value) ? value : value === undefined ? [] : [value]) urlParams.append(key, item);
    }
    const query = urlParams.get('query') || '';
    const page = Number(urlParams.get('page')) || 1;
    const sort = parseSearchSort(urlParams.get('sort') ?? undefined);
    const memberRankingEnabled = process.env.MEMBER_SEARCH_RERANK_ENABLED === "true";
    let filters: SearchFilters;
    try {
        filters = readSearchFilters(urlParams);
    } catch (error) {
        if (!(error instanceof InvalidSearchFilters)) throw error;
        return <HomeContent query={query} filters={null} memberRankingEnabled={memberRankingEnabled}>{null}</HomeContent>;
    }
    const filterKey = writeSearchFilters(new URLSearchParams(), filters).toString();
    if (!query && !filterKey) {
        return (
            <HomeContent query={query} filters={filters} memberRankingEnabled={memberRankingEnabled}>
                <Suspense key={page} fallback={<VideoGrid isLoading={true} videos={[]} />}>
                    <TrendingSlot page={page} />
                </Suspense>
            </HomeContent>
        );
    }

    const rank = urlParams.get("rank");
    const snapshot = rank && /^[a-f0-9]{32}$/.test(rank) ? rank : null;
    const eligible = memberRankingEnabled && sort === "relevance" && query.trim()
        && [...query].length <= 500 && Number.isSafeInteger(page) && (page === 1 || (page > 1 && snapshot));
    const standardResults = <>
            <Suspense fallback={null}>
                <StreamingSearchFallbackNotice query={query} page={page} sort={sort} filterKey={filterKey} />
            </Suspense>
            <Suspense key={`${query}-${page}-${sort}-${filterKey}`} fallback={
                <div className="space-y-8 animate-in fade-in duration-300">
                    <VideoGrid isLoading={true} videos={[]} />
                </div>
            }>
                <StreamingVideoGrid query={query} page={page} sort={sort} filterKey={filterKey} />
            </Suspense>
            <Suspense fallback={null}>
                <StreamingPagination query={query} page={page} sort={sort} filterKey={filterKey} />
            </Suspense>
    </>;
    return (
        <HomeContent query={query} filters={filters} memberRankingEnabled={memberRankingEnabled}>
            {eligible ?
                <MemberSearchResults query={query} page={page} filterKey={filterKey} snapshot={snapshot}>
                    {standardResults}
                </MemberSearchResults> : standardResults}
        </HomeContent>
    );
}
