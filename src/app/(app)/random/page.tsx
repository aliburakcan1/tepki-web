import { Button } from "@/components/ui/button";
import { VideoCard } from "@/components/video-card";
import { getRandomVideo } from "@/lib/api-server";
import Link from "next/link";
import { Suspense } from "react";
import { VideoSkeleton } from "@/components/twitter-video-embed";
import { RandomPageContent } from "../_components/random-page-content";

export const revalidate = 0;

async function RandomVideo() {
    const video = await getRandomVideo();
    if (!video) {
        return null;
    }
    return (
        <div className="max-w-2xl mx-auto">
            <VideoCard video={video} />
        </div>
    )
}

export default function RandomPage() {
    return (
        <RandomPageContent>
            <section className="my-8">
                <Suspense fallback={<div className="max-w-2xl mx-auto"><VideoSkeleton/></div>}>
                    <RandomVideo />
                </Suspense>
            </section>
        </RandomPageContent>
    );
}
