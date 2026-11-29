'use client'

import { useAuth } from "@/context/auth-provider";
import { useLanguage } from "@/context/language-provider";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { Video } from "@/lib/types";
import { useFavorites } from "@/hooks/use-favorites";
import { VideoGrid } from "@/components/video-grid";
import { VideoCard } from "@/components/video-card";
import { VideoSkeleton } from "@/components/twitter-video-embed";

// Streaming video item with staggered animation
function StreamingVideoItem({ video, index, isVisible }: { video: Video; index: number; isVisible: boolean }) {
    const [revealed, setRevealed] = useState(false);
    
    useEffect(() => {
        if (!isVisible) return;
        // Staggered delay for one-by-one streaming effect
        const timer = setTimeout(() => {
            setRevealed(true);
        }, index * 50);
        return () => {
            clearTimeout(timer);
            setRevealed(false);
        };
    }, [isVisible, index]);
    
    if (!isVisible || !revealed) {
        return <VideoSkeleton />;
    }
    
    return (
        <div 
            className="animate-in fade-in-0 slide-in-from-bottom-4"
            style={{ animationDuration: '400ms' }}
        >
            <VideoCard video={video} position={index} />
        </div>
    );
}

// Streaming grid for favorites
function StreamingFavoritesGrid({ videos, isLoading }: { videos: Video[]; isLoading: boolean }) {
    const { t } = useLanguage();
    const isStreaming = !isLoading && videos.length > 0;
    
    if (isLoading) {
        return (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {Array.from({ length: 12 }).map((_, i) => (
                    <VideoSkeleton key={i} />
                ))}
            </div>
        );
    }
    
    if (videos.length === 0) {
        return null;
    }
    
    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {videos.map((video, index) => (
                <StreamingVideoItem 
                    key={video.id} 
                    video={video} 
                    index={index} 
                    isVisible={isStreaming} 
                />
            ))}
        </div>
    );
}

export default function FavoritesPage() {
    const { user, loading } = useAuth();
    const { t } = useLanguage();
    const router = useRouter();
    const { favoritesLoaded, getFavoriteVideos } = useFavorites();
    const [videos, setVideos] = useState<Video[]>([]);
    const [isFetching, setIsFetching] = useState(true);

    useEffect(() => {
        if (!loading && !user) {
            router.push('/login');
        }
    }, [user, loading, router]);

    useEffect(() => {
        if (!user || !favoritesLoaded) return;
        let active = true;
        getFavoriteVideos().then(favVideos => {
            if (!active) return;
            setVideos(favVideos);
        }).catch(() => {
            if (active) setVideos([]);
        }).finally(() => {
            if (active) setIsFetching(false);
        });
        return () => { active = false; };
    }, [user, favoritesLoaded, getFavoriteVideos]);

    if (loading || !user) {
        return <VideoGrid isLoading={true} videos={[]} />;
    }

    return (
        <div className="container max-w-screen-2xl mx-auto px-4 py-8">
            <section className="text-center my-8">
                <h1 className="text-4xl font-headline font-bold">{t.favorites.title}</h1>
                <p className="text-muted-foreground mt-2">{t.favorites.subtitle}</p>
            </section>
            
            <StreamingFavoritesGrid videos={videos} isLoading={isFetching} />
            
            {!isFetching && videos.length === 0 && (
                <div className="text-center text-muted-foreground mt-8">
                    {t.favorites.noFavorites}
                </div>
            )}
        </div>
    );
}
