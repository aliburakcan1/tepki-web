'use client'

import { VideoGrid } from "@/components/video-grid";
import { Button } from "@/components/ui/button";
import type { Video } from "@/lib/types";
import { getPopularVideos } from "@/lib/api";
import { useState, useTransition } from "react";

type Filter = 'daily' | 'weekly' | 'monthly';
const filters: { value: Filter, label: string, days: number }[] = [
    { value: 'daily', label: 'Daily', days: 1 },
    { value: 'weekly', label: 'Weekly', days: 7 },
    { value: 'monthly', label: 'Monthly', days: 30 },
];

export default function PopularClient({ initialVideos }: { initialVideos: Video[] }) {
    const [videos, setVideos] = useState<Video[]>(initialVideos);
    const [activeFilter, setActiveFilter] = useState<Filter>('weekly');
    const [isPending, startTransition] = useTransition();

    const handleFilterChange = (filter: Filter) => {
        setActiveFilter(filter);
        startTransition(async () => {
            const selectedFilter = filters.find(f => f.value === filter);
            if (selectedFilter) {
                const newVideos = await getPopularVideos(selectedFilter.days);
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
