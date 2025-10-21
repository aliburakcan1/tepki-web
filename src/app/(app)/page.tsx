import { Logo } from "@/components/logo";
import { Pagination } from "@/components/pagination";
import { TagCloud } from "@/components/tag-cloud";
import { VideoGrid } from "@/components/video-grid";
import { getLastAddedVideos, searchVideos } from "@/lib/api-server";
import { Suspense } from "react";
import { SearchHandler } from "./_components/search-handler";
import { Skeleton } from "@/components/ui/skeleton";
import { Loader2 } from "lucide-react";
import { HomeContent } from "./_components/home-content";

export const revalidate = 60; // Revalidate every 60 seconds

async function SearchResults({ query, page }: { query: string; page: number }) {
    let result;
    if (query) {
        result = await searchVideos(query, page);
    } else {
        result = await getLastAddedVideos(page);
    }
    const { videos, hasMore } = result;

    return (
        <>
            <VideoGrid videos={videos} />
            {(videos.length > 0 || page > 1) && <Pagination hasMore={hasMore} currentPage={page} />}
        </>
    );
}

export default async function HomePage({ searchParams }: {
    searchParams?: Promise<{
        query?: string;
        page?: string;
    }>;
}) {
    const params = await searchParams;
    const query = params?.query || '';
    const page = Number(params?.page) || 1;

    return (
        <HomeContent query={query} page={page}>
            <Suspense key={`${query}-${page}`} fallback={
                <div className="space-y-8 animate-in fade-in duration-300">
                    <VideoGrid isLoading={true} videos={[]} />
                </div>
            }>
                <SearchResults query={query} page={page} />
            </Suspense>
        </HomeContent>
    );
}
