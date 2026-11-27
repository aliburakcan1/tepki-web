import { Suspense } from "react";
import { getVideoBySlug, getSimilarVideos } from "@/lib/api-server";
import { notFound } from "next/navigation";
import { VideoDetailHeader } from "./video-detail-header";
import { VideoEmbed } from "./video-embed";
import { SimilarVideos } from "./similar-videos";
import { Skeleton } from "@/components/ui/skeleton";
import type { Metadata } from "next";
import type { Video } from "@/lib/types";
import { createVideoSlug } from "@/lib/utils";

interface VideoPageProps {
    params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: VideoPageProps): Promise<Metadata> {
    const { slug } = await params;
    const video = await getVideoBySlug(slug);

    if (!video) {
        notFound();
    }

    return {
        title: video.title,
        description: video.description && video.description !== 'No description available.'
            ? video.description
            : `Tepki'de ${video.title} videosunu izle.`,
        alternates: {
            canonical: `/video/${createVideoSlug(video.title)}`,
        },
        openGraph: {
            type: 'website',
            title: video.title,
            description: video.description && video.description !== 'No description available.'
                ? video.description
                : `Tepki'de ${video.title} videosunu izle.`,
        },
        twitter: {
            card: 'summary_large_image',
            title: video.title,
            description: video.description && video.description !== 'No description available.'
                ? video.description
                : `Tepki'de ${video.title} videosunu izle.`,
        },
    };
}

// Server component that fetches and renders the video embed
async function VideoEmbedLoader({ slug }: { slug: string }) {
    const video = await getVideoBySlug(slug);
    if (!video) return null;
    return <VideoEmbed video={video} />;
}

// Server component that fetches and renders similar videos
async function SimilarVideosLoader({ slug }: { slug: string }) {
    const video = await getVideoBySlug(slug);
    if (!video) return null;
    const similarVideos = await getSimilarVideos(video.tweet_id, 8);
    return <SimilarVideos videos={similarVideos.videos} fallbackUsed={similarVideos.fallback_used} />;
}

function VideoDetailHeaderSkeleton() {
    return (
        <>
            <Skeleton className="h-9 w-3/4 mb-4" />
            <div className="flex flex-wrap gap-2 mb-4">
                <Skeleton className="h-5 w-24" />
                <Skeleton className="h-5 w-32" />
            </div>
            <div className="flex flex-wrap gap-2 mb-4">
                <Skeleton className="h-6 w-16 rounded-full" />
                <Skeleton className="h-6 w-20 rounded-full" />
                <Skeleton className="h-6 w-14 rounded-full" />
            </div>
        </>
    );
}

function VideoEmbedSkeleton() {
    return (
        <div className="rounded-lg border bg-card overflow-hidden">
            <Skeleton className="aspect-video w-full" />
            <div className="p-4 flex justify-between items-center">
                <Skeleton className="h-10 w-10 rounded-md" />
                <div className="flex gap-2">
                    <Skeleton className="h-10 w-10 rounded-md" />
                    <Skeleton className="h-10 w-10 rounded-md" />
                </div>
            </div>
        </div>
    );
}

function SimilarVideosSkeleton() {
    return (
        <div className="mt-12">
            <Skeleton className="h-8 w-48 mb-6" />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {[...Array(8)].map((_, i) => (
                    <div key={i} className="space-y-2">
                        <Skeleton className="aspect-video w-full rounded-lg" />
                        <Skeleton className="h-4 w-full" />
                        <Skeleton className="h-4 w-2/3" />
                    </div>
                ))}
            </div>
        </div>
    );
}

// Server component that fetches and renders the video header
async function VideoDetailHeaderLoader({ slug }: { slug: string }) {
    const video = await getVideoBySlug(slug);
    if (!video) {
        notFound();
    }
    return <VideoDetailHeader video={video} />;
}

export default async function VideoPage({ params }: VideoPageProps) {
    const { slug } = await params;
    // Resolve before streaming starts so unknown slugs return a real 404 status
    if (!(await getVideoBySlug(slug))) {
        notFound();
    }

    return (
        <div className="container max-w-screen-2xl mx-auto px-4 py-8 animate-in fade-in duration-200">
            {/* Main Video Section */}
            <div className="max-w-4xl mx-auto mb-12">
                {/* Video Details: title, metadata, tags - Streams first */}
                <Suspense fallback={<VideoDetailHeaderSkeleton />}>
                    <VideoDetailHeaderLoader slug={slug} />
                </Suspense>

                {/* Video Player with actions - Streams separately */}
                <Suspense fallback={<VideoEmbedSkeleton />}>
                    <VideoEmbedLoader slug={slug} />
                </Suspense>
            </div>

            {/* Similar Videos Section - Streamed in separately */}
            <Suspense fallback={<SimilarVideosSkeleton />}>
                <SimilarVideosLoader slug={slug} />
            </Suspense>
        </div>
    );
}
