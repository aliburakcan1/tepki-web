import { TwitterVideoEmbedMemo, VideoSkeleton } from "@/components/twitter-video-embed";
import { getSimilarVideos, getVideoDetails } from "@/lib/api-server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";
import { extractTweetIdFromSlug } from "@/lib/utils";
import { CATEGORY_EMOJIS } from "@/lib/constants";
import { VideoGrid } from "@/components/video-grid";
import { VideoDetailContent } from "../../_components/video-detail-content";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;
    const tweetId = extractTweetIdFromSlug(slug);
    const video = await getVideoDetails(tweetId);
    if (!video) {
        return { title: "Video Not Found" };
    }
    return {
        title: `${video.title} | Tepki`,
        description: video.description,
    };
}

async function SimilarVideos({ tweetId }: { tweetId: string }) {
    const similarVideos = await getSimilarVideos(tweetId, 12);
    if (!similarVideos || similarVideos.length === 0) {
        return null;
    }
    return <VideoGrid videos={similarVideos} />;
}

export default async function VideoPage({ params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;
    const tweetId = extractTweetIdFromSlug(slug);
    const video = await getVideoDetails(tweetId);
    
    if (!video) {
        notFound();
    }

    return (
        <VideoDetailContent video={video}>
            <Suspense fallback={<VideoGrid videos={[]} isLoading={true} />}>
                <SimilarVideos tweetId={tweetId} />
            </Suspense>
        </VideoDetailContent>
    );
}
