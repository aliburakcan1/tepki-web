'use client'

import { VideoGrid } from "@/components/video-grid";
import { Button } from "@/components/ui/button";
import type { Video } from "@/lib/types";
import { getPopularVideosAction } from "@/app/actions";
import { useState, useTransition } from "react";
import { useLanguage } from "@/context/language-provider";
import { useActivityLogger } from "@/hooks/use-activity-logger";

type Filter = 'daily' | 'weekly' | 'monthly';

export default function PopularClient({ initialVideos }: { initialVideos: Video[] }) {
    const [videos, setVideos] = useState<Video[]>(initialVideos);
    const [activeFilter, setActiveFilter] = useState<Filter>('weekly');
    const [isPending, startTransition] = useTransition();
    const { t } = useLanguage();
    const { logClick } = useActivityLogger();

    const filters: { value: Filter, label: string, days: number }[] = [
        { value: 'daily', label: t.popular.daily, days: 1 },
        { value: 'weekly', label: t.popular.weekly, days: 7 },
        { value: 'monthly', label: t.popular.monthly, days: 30 },
    ];

    const handleFilterChange = (filter: Filter) => {
        setActiveFilter(filter);
        
        // Log the filter change
        const selectedFilter = filters.find(f => f.value === filter);
        if (selectedFilter) {
            logClick('navigation_click', undefined, {
                filter_type: filter,
                filter_days: selectedFilter.days,
                source: 'popular_page',
                action: 'filter_change'
            });
        }
        
        startTransition(async () => {
            if (selectedFilter) {
                const newVideos = await getPopularVideosAction(selectedFilter.days);
                setVideos(newVideos);
            }
        });
    };

    return (
        <>
            <div className="flex justify-center gap-2 mb-8">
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
            <VideoGrid videos={videos} isLoading={isPending} />
        </>
    )
}
