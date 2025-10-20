import { TwitterVideoEmbedMemo, VideoSkeleton } from "@/components/twitter-video-embed";
import { getSimilarVideos, getVideoDetails } from "@/lib/api";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";
import { Clock, Eye, User } from "lucide-react";
import type { Video } from "@/lib/types";
import Image from "next/image";

export async function generateMetadata({ params }: { params: { id: string } }) {
    const video = await getVideoDetails(params.id);
    if (!video) {
        return { title: "Video Not Found" };
    }
    return {
        title: `${video.title} | Xplorer`,
        description: video.description,
    };
}

async function VideoContent({ id }: { id:string }) {
    const video = await getVideoDetails(id);
    if (!video) {
        notFound();
    }

    return (
        <div className="grid lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2">
                <div className="bg-card rounded-lg overflow-hidden shadow-lg">
                    <TwitterVideoEmbedMemo tweetId={video.tweet_id} />
                </div>
                <div className="mt-4">
                    <h1 className="text-3xl font-headline font-bold">{video.title}</h1>
                    <div className="flex flex-wrap items-center gap-4 text-muted-foreground text-sm mt-2">
                        {video.author && <span className="flex items-center gap-1.5"><User className="w-4 h-4"/>{video.author}</span>}
                        {typeof video.views === 'number' && <span className="flex items-center gap-1.5"><Eye className="w-4 h-4"/>{video.views.toLocaleString()} views</span>}
                        {video.duration && <span className="flex items-center gap-1.5"><Clock className="w-4 h-4"/>{video.duration}</span>}
                    </div>
                    <p className="mt-4 text-foreground/80">{video.description}</p>
                    <div className="flex flex-wrap gap-2 mt-4">
                        {video.tags?.map(tag => (
                             <Link href={`/?query=${tag}`} key={tag}>
                                <Badge variant="secondary" className="hover:bg-primary hover:text-primary-foreground transition-colors">#{tag}</Badge>
                            </Link>
                        ))}
                    </div>
                </div>
            </div>
            <aside>
                <h2 className="text-2xl font-headline font-bold mb-4">Similar Videos</h2>
                <Suspense fallback={<div className="space-y-4">{Array.from({length: 4}).map((_,i)=><VideoSkeleton key={i}/>)}</div>}>
                    <SimilarVideos id={id} />
                </Suspense>
            </aside>
        </div>
    );
}

async function SimilarVideos({ id }: { id: string }) {
    const similarVideos = await getSimilarVideos(id, 6);
    if (!similarVideos || similarVideos.length === 0) {
        return <p className="text-sm text-muted-foreground">No similar videos found.</p>
    }
    // Use a different grid for the sidebar
    return (
        <div className="grid grid-cols-1 gap-4">
            {similarVideos.map((video: Video) => (
                 <Link href={`/video/${video.id}`} key={video.id} className="flex gap-4 bg-card p-2 rounded-lg hover:bg-card/80 transition-colors">
                    <div className="w-1/3 relative aspect-video">
                        <Image src={`https://picsum.photos/seed/${video.id}/200/120`} alt={video.title} fill className="rounded object-cover" data-ai-hint="video thumbnail"/>
                    </div>
                    <div className="w-2/3">
                        <h3 className="font-headline font-semibold text-sm line-clamp-2">{video.title}</h3>
                        {typeof video.views === 'number' && <p className="text-xs text-muted-foreground">{video.views.toLocaleString()} views</p>}
                    </div>
                 </Link>
            ))}
        </div>
    );
}

export default function VideoPage({ params }: { params: { id: string } }) {
    return (
        <div className="container max-w-screen-2xl mx-auto px-4 py-8">
            <Suspense fallback={<div className="w-full h-96"><VideoSkeleton/></div>}>
                <VideoContent id={params.id} />
            </Suspense>
        </div>
    );
}
