import { Button } from "@/components/ui/button";
import { VideoCard } from "@/components/video-card";
import { getRandomVideo } from "@/lib/api";
import Link from "next/link";
import { Suspense } from "react";
import { VideoSkeleton } from "@/components/twitter-video-embed";

export const revalidate = 0;

async function RandomVideo() {
    const video = await getRandomVideo();
    if (!video) {
        return <p className="text-center text-muted-foreground">Could not load a random video. Please try again.</p>;
    }
    return (
        <div className="max-w-2xl mx-auto">
            <VideoCard video={video} />
        </div>
    )
}

export default function RandomPage() {
    return (
        <div className="container max-w-screen-2xl mx-auto px-4 py-8">
            <section className="text-center my-8">
                <h1 className="text-4xl font-headline font-bold">Random Video 🎲</h1>
                <p className="text-muted-foreground mt-2">Feeling lucky? Here is a random video for you.</p>
                 <Button asChild className="mt-4">
                    <Link href="/random">Get Another One</Link>
                </Button>
            </section>

            <section className="my-8">
                <Suspense fallback={<div className="max-w-2xl mx-auto"><VideoSkeleton/></div>}>
                    <RandomVideo />
                </Suspense>
            </section>
        </div>
    );
}
