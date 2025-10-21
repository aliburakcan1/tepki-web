'use client'

import { useAuth } from "@/context/auth-provider";
import { useLanguage } from "@/context/language-provider";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { Video } from "@/lib/types";
import { useFavorites } from "@/hooks/use-favorites";
import { VideoGrid } from "@/components/video-grid";

export default function FavoritesPage() {
    const { user, loading } = useAuth();
    const { t } = useLanguage();
    const router = useRouter();
    const { getFavoriteVideos } = useFavorites();
    const [videos, setVideos] = useState<Video[]>([]);
    const [isFetching, setIsFetching] = useState(true);

    useEffect(() => {
        if (!loading && !user) {
            router.push('/login');
        }
    }, [user, loading, router]);

    useEffect(() => {
        if (user) {
            getFavoriteVideos().then(favVideos => {
                setVideos(favVideos);
                setIsFetching(false);
            });
        }
    }, [user, getFavoriteVideos]);

    if (loading || !user) {
        return <VideoGrid isLoading={true} videos={[]} />;
    }

    return (
        <div className="container max-w-screen-2xl mx-auto px-4 py-8">
            <section className="text-center my-8">
                <h1 className="text-4xl font-headline font-bold">{t.favorites.title}</h1>
                <p className="text-muted-foreground mt-2">{t.favorites.subtitle}</p>
            </section>
            
            <VideoGrid videos={videos} isLoading={isFetching} />
            
            {!isFetching && videos.length === 0 && (
                <div className="text-center text-muted-foreground mt-8">
                    {t.favorites.noFavorites}
                </div>
            )}
        </div>
    );
}
