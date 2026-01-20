'use client';

import { VideoCard } from "@/components/video-card";
import { VideoSkeleton } from "@/components/twitter-video-embed";
import { getRandomVideoAction } from "@/app/actions";
import { useLanguage } from "@/context/language-provider";
import { useActivityLogger } from "@/hooks/use-activity-logger";
import { Button } from "@/components/ui/button";
import { useState, useEffect, useTransition } from "react";
import type { Video } from "@/lib/types";

export default function RandomPage() {
    const { t } = useLanguage();
    const { logClick } = useActivityLogger();
    const [video, setVideo] = useState<Video | null>(null);
    const [isPending, startTransition] = useTransition();
    const [isInitialLoad, setIsInitialLoad] = useState(true);

    const fetchRandomVideo = () => {
        startTransition(async () => {
            const newVideo = await getRandomVideoAction();
            setVideo(newVideo);
            setIsInitialLoad(false);
        });
    };

    // Fetch initial video on mount
    useEffect(() => {
        fetchRandomVideo();
    }, []);

    const handleGetAnotherClick = () => {
        logClick('navigation_click', undefined, {
            action: 'get_another_random',
            source: 'random_page'
        });
        fetchRandomVideo();
    };

    return (
        <div className="container max-w-screen-2xl mx-auto px-4 py-8">
            <section className="text-center my-8">
                <h1 className="text-4xl font-headline font-bold">{t.random.title}</h1>
                <p className="text-muted-foreground mt-2">{t.random.subtitle}</p>
                <Button 
                    onClick={handleGetAnotherClick} 
                    className="mt-4"
                    disabled={isPending}
                >
                    {isPending ? t.random.loading || 'Loading...' : t.random.getAnotherOne}
                </Button>
            </section>
            
            <section className="my-8">
                <div className="max-w-2xl mx-auto">
                    {(isPending || isInitialLoad) ? (
                        <VideoSkeleton />
                    ) : video ? (
                        <div className="animate-in fade-in-0 slide-in-from-bottom-4" style={{ animationDuration: '400ms' }}>
                            <VideoCard video={video} />
                        </div>
                    ) : (
                        <p className="text-center text-muted-foreground">{t.videoGrid?.noVideos || 'No video found'}</p>
                    )}
                </div>
            </section>
        </div>
    );
}
