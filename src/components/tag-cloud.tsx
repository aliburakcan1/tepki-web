'use client';
import { getTags } from "@/lib/api";
import { Tag } from "@/lib/types";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Skeleton } from "./ui/skeleton";

const categoryEmojis: Record<string, string> = {
    sport: '⚽',
    music: '🎶',
    animal: '🐾',
    people: '👨‍👩‍👧‍👦',
    program: '🎬',
    tags: '🏷️',
    default: '✨'
};


export function TagCloud() {
    const [tags, setTags] = useState<Tag[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        getTags().then(data => {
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

    if (isLoading) {
        return (
            <div className="w-full overflow-hidden">
                <div className="flex gap-4 p-4">
                    {Array.from({ length: 15 }).map((_, i) => (
                        <Skeleton key={i} className="h-8 rounded-full" style={{ width: `${Math.random() * 80 + 60}px`}} />
                    ))}
                </div>
            </div>
        )
    }

    const maxCount = Math.max(...tags.map(t => t.count), 0);

    return (
        <div className="relative w-full overflow-hidden py-4 my-8 bg-card border-y">
            <div className="absolute inset-0 pointer-events-none bg-gradient-to-r from-background via-transparent to-background" />
             <div
                className="flex gap-4 animate-scroll"
                style={{'--animation-duration': '40s'} as React.CSSProperties}
            >
                {[...tags, ...tags].map((tag, index) => (
                    <Link
                        key={`${tag.name}-${index}`}
                        href={`/?query=${tag.name}`}
                        className="flex-shrink-0 font-headline font-bold whitespace-nowrap text-foreground/70 hover:text-primary transition-colors duration-300"
                        style={{ fontSize: getFontSize(tag.count, maxCount) }}
                    >
                        {categoryEmojis[tag.category] || categoryEmojis.default} #{tag.name}
                    </Link>
                ))}
            </div>
        </div>
    )
}
