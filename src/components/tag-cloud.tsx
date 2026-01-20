'use client';
import { getTagsAction } from "@/app/actions";
import { Tag } from "@/lib/types";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Skeleton } from "./ui/skeleton";
import { CATEGORY_EMOJIS } from "@/lib/constants";
import { useActivityLogger } from "@/hooks/use-activity-logger";


export function TagCloud() {
    const [tags, setTags] = useState<Tag[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const { logClick } = useActivityLogger();

    useEffect(() => {
        getTagsAction().then((data: Tag[]) => {
            setTags(data);
            setIsLoading(false);
        });
    }, []);

    const getFontSize = (count: number, maxCount: number) => {
        const minSize = 1; // text-base
        const maxSize = 2.25; // text-4xl
        if (maxCount === 0) return `${minSize}rem`;
        const size = minSize + (maxSize - minSize) * (count / maxCount);
        return `${size}rem`;
    };

    const skeletonWidths = useMemo(() => (
        Array.from({ length: 15 }, (_, i) => 60 + ((i * 37) % 80))
    ), []);

    if (isLoading) {
        return (
            <div className="w-full overflow-hidden">
                <div className="flex gap-4 p-4">
                    {skeletonWidths.map((width, i) => (
                        <Skeleton key={i} className="h-8 rounded-full" style={{ width: `${width}px`}} />
                    ))}
                </div>
            </div>
        )
    }

    const maxCount = Math.max(...tags.map(t => t.count), 0);
    
    const handleTagClick = (tagName: string, category: string) => {
        // Fire and forget - don't block navigation
        logClick('tag_click', undefined, {
            tag: tagName,
            category,
            source: 'tag_cloud'
        });
    };

    return (
        <div className="relative w-full overflow-hidden py-4 my-8 bg-card border-y">
            <div className="absolute inset-0 pointer-events-none bg-gradient-to-r from-background via-transparent to-background z-10" />
             <div
                className="flex gap-4 animate-scroll w-max"
                style={{'--animation-duration': '20s'} as React.CSSProperties}
            >
                {[...tags, ...tags].map((tag, index) => (
                    <Link
                        key={`${tag.name}-${index}`}
                        href={`/?query=${tag.name}`}
                        className="flex-shrink-0 font-headline font-bold whitespace-nowrap text-foreground/70 hover:text-primary transition-colors duration-300"
                        style={{ fontSize: getFontSize(tag.count, maxCount) }}
                        onClick={() => handleTagClick(tag.name, tag.category)}
                    >
                        {CATEGORY_EMOJIS[tag.category] || CATEGORY_EMOJIS.default} #{tag.name}
                    </Link>
                ))}
            </div>
        </div>
    )
}
