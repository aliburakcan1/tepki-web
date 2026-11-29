'use client';

import { VideoCard } from "@/components/video-card";
import { VideoSkeleton } from "@/components/twitter-video-embed";
import { getRandomVideoAction } from "@/app/actions";
import { useLanguage } from "@/context/language-provider";
import { useActivityLogger } from "@/hooks/use-activity-logger";
import { Button } from "@/components/ui/button";
import { useState, useEffect, useTransition, useRef, useCallback } from "react";
import type { Video } from "@/lib/types";

const HISTORY_KEY = 'tepki_random_seen';

export default function RandomPage() {
    const { t } = useLanguage();
    const { logClick } = useActivityLogger();
    const [video, setVideo] = useState<Video | null>(null);
    const [isPending, startTransition] = useTransition();
    const [isInitialLoad, setIsInitialLoad] = useState(true);
    const [requestFailed, setRequestFailed] = useState(false);
    const seenIds = useRef<string[]>([]);
    const initialized = useRef(false);

    const fetchRandomVideo = useCallback(() => {
        startTransition(async () => {
            setRequestFailed(false);
            try {
                const newVideo = await getRandomVideoAction(seenIds.current);
                if (newVideo) {
                    seenIds.current = [...seenIds.current.filter(id => id !== newVideo.id), newVideo.id].slice(-50);
                    try {
                        sessionStorage.setItem(HISTORY_KEY, JSON.stringify(seenIds.current));
                    } catch (error) {
                        console.warn('Random history could not be saved; keeping in-memory history', error);
                    }
                }
                setVideo(newVideo);
            } catch (error) {
                console.error('Random video request failed', error);
                setRequestFailed(true);
            } finally {
                setIsInitialLoad(false);
            }
        });
    }, []);

    // Fetch initial video on mount
    useEffect(() => {
        if (initialized.current) return;
        initialized.current = true;
        try {
            const stored: unknown = JSON.parse(sessionStorage.getItem(HISTORY_KEY) || '[]');
            if (!Array.isArray(stored) || stored.some(id => typeof id !== 'string' || !/^[0-9]{1,20}$/.test(id))) {
                throw new Error('Invalid random history');
            }
            seenIds.current = stored.slice(-50);
        } catch (error) {
            console.warn('Random history could not be restored; starting in-memory history', error);
        }
        fetchRandomVideo();
    }, [fetchRandomVideo]);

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
                    disabled={isPending || isInitialLoad}
                >
                    {isPending || isInitialLoad ? t.random.loading || 'Loading...' : t.random.getAnotherOne}
                </Button>
            </section>
            
            <section className="my-8">
                <div className="max-w-[560px] mx-auto">
                    {(isPending || isInitialLoad) ? (
                        <VideoSkeleton />
                    ) : requestFailed ? (
                        <p role="alert" className="text-center text-destructive">{t.random.couldNotLoad}</p>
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
