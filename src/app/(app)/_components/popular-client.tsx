'use client'

import { VideoGrid } from "@/components/video-grid";
import { VideoCard } from "@/components/video-card";
import { VideoSkeleton } from "@/components/twitter-video-embed";
import { Button } from "@/components/ui/button";
import type { Video } from "@/lib/types";
import { getPopularVideosAction } from "@/app/actions";
import { useState, useTransition, useEffect } from "react";
import { useLanguage } from "@/context/language-provider";
import { useActivityLogger } from "@/hooks/use-activity-logger";

type Filter = 'daily' | 'weekly' | 'monthly' | 'yearly';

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

// Streaming grid with staggered loading effect
function StreamingPopularGrid({ videos, isLoading }: { videos: Video[]; isLoading: boolean }) {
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
        return (
            <div className="text-center py-16 animate-in fade-in duration-500">
                <p className="text-xl text-muted-foreground">{t.videoGrid.noVideos}</p>
                <p className="text-sm text-muted-foreground mt-2">{t.videoGrid.tryDifferent}</p>
            </div>
        );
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

export default function PopularClient({ initialVideos }: { initialVideos: Video[] }) {
    const [videos, setVideos] = useState<Video[]>(initialVideos);
    const [activeFilter, setActiveFilter] = useState<Filter>('weekly');
    const [isPending, startTransition] = useTransition();
    const [streamKey, setStreamKey] = useState(0);
    const { t } = useLanguage();
    const { logClick } = useActivityLogger();

    const filters: { value: Filter, label: string, days: number, period?: 'year' }[] = [
        { value: 'daily', label: t.popular.daily, days: 1 },
        { value: 'weekly', label: t.popular.weekly, days: 7 },
        { value: 'monthly', label: t.popular.monthly, days: 30 },
        { value: 'yearly', label: t.popular.yearly, days: 7, period: 'year' },
    ];

    const handleFilterChange = (filter: Filter) => {
        setActiveFilter(filter);
        
        // Log the filter change
        const selectedFilter = filters.find(f => f.value === filter);
        if (selectedFilter) {
            logClick('navigation_click', undefined, {
                filter_type: filter,
                ...(selectedFilter.period ? { filter_period: selectedFilter.period } : { filter_days: selectedFilter.days }),
                source: 'popular_page',
                action: 'filter_change'
            });
        }
        
        startTransition(async () => {
            if (selectedFilter) {
                const newVideos = await getPopularVideosAction(selectedFilter.days, 12, selectedFilter.period);
                setVideos(newVideos);
                setStreamKey(prev => prev + 1); // Trigger re-streaming
            }
        });
    };

    return (
        <>
            <div className="flex flex-wrap justify-center gap-2 mb-8">
                {filters.map(filter => (
                    <Button
                        key={filter.value}
                        variant={activeFilter === filter.value ? 'default' : 'outline'}
                        onClick={() => handleFilterChange(filter.value)}
                        disabled={isPending}
                    >
                        {filter.label}
                    </Button>
                ))}
            </div>
            <StreamingPopularGrid key={streamKey} videos={videos} isLoading={isPending} />
        </>
    )
}
