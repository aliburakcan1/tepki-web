import { Logo } from "@/components/logo";
import { Pagination } from "@/components/pagination";
import { TagCloud } from "@/components/tag-cloud";
import { VideoGrid } from "@/components/video-grid";
import { getLastAddedVideos, searchVideos } from "@/lib/api";
import { Suspense } from "react";
import { SearchHandler } from "./_components/search-handler";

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
        <div className="container max-w-screen-2xl mx-auto px-4 py-8">
            <section className="text-center my-12 flex flex-col items-center gap-6">
                <Logo />
                <p className="text-muted-foreground max-w-2xl">Discover a universe of content 🪐. Search for specific videos or use the tag cloud below to start your journey.</p>
                <SearchHandler />
            </section>
            
            <TagCloud />

            <section className="my-12">
                {query && (
                    <h2 className="text-3xl font-headline font-bold mb-8">
                        Results for &quot;{query}&quot;
                    </h2>
                )}
                <Suspense fallback={<VideoGrid isLoading={true} videos={[]} />}>
                    <SearchResults query={query} page={page} />
                </Suspense>
            </section>
        </div>
    );
}
