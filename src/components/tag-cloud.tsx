'use client';
import { getTagsAction } from "@/app/actions";
import { Tag } from "@/lib/types";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Skeleton } from "./ui/skeleton";
import { Button } from "./ui/button";
import { Pause, Play } from "lucide-react";
import { CATEGORY_EMOJIS } from "@/lib/constants";
import { useActivityLogger } from "@/hooks/use-activity-logger";
import { useNavigation } from "@/context/navigation-provider";
import { useLanguage } from "@/context/language-provider";
import { SectionError } from "@/components/section-error";


export function TagCloud() {
    const [tags, setTags] = useState<Tag[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [hasError, setHasError] = useState(false);
    const [attempt, setAttempt] = useState(0);
    const { logClick } = useActivityLogger();
    const { t } = useLanguage();
    const router = useRouter();
    const { isPending, startTransition } = useNavigation();
    const [paused, setPaused] = useState(false);

    useEffect(() => {
        let active = true;
        getTagsAction().then((data: Tag[]) => {
            if (!active) return;
            setTags(data);
            setIsLoading(false);
            setHasError(false);
        }).catch(() => {
            if (!active) return;
            setHasError(true);
            setIsLoading(false);
        });
        return () => { active = false; };
    }, [attempt]);

    const getFontSize = (count: number, maxCount: number) => {
        const minSize = 0.875;
        const maxSize = 1.5;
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

    if (hasError) {
        return (
            <div role="region" aria-label={t.home.tagCloud}>
                <SectionError message={t.errors.tagsFailed} onRetry={() => {
                    setIsLoading(true);
                    setAttempt(value => value + 1);
                }} />
            </div>
        );
    }

    if (tags.length === 0) {
        return <div role="region" aria-label={t.home.tagCloud} className="my-8 text-center text-muted-foreground">{t.home.noTags}</div>;
    }

    const maxCount = Math.max(...tags.map(t => t.count), 0);
    
    const handleTagClick = (e: React.MouseEvent, tagName: string, category: string) => {
        e.preventDefault();
        
        // Navigate immediately with transition for loading state
        startTransition(() => {
            router.push(`/?query=${encodeURIComponent(tagName)}`);
        });
        
        // Fire and forget - don't block navigation
        logClick('tag_click', undefined, {
            tag: tagName,
            category,
            source: 'tag_cloud'
        });
    };

    return (
        <div className="tag-cloud-container relative w-full overflow-hidden py-2 my-8 bg-card border-y" role="region" aria-label={t.home.tagCloud}>
            {tags.length > 0 && (
                <div className="relative z-20 mb-2 flex justify-end px-3 motion-reduce:hidden">
                    <Button type="button" variant="outline" size="sm" aria-controls="tag-cloud-track" onClick={() => setPaused(!paused)}>
                        {paused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
                        {paused ? t.home.resumeTags : t.home.pauseTags}
                    </Button>
                </div>
            )}
            <div className="tag-cloud-fade absolute inset-0 pointer-events-none bg-gradient-to-r from-background via-transparent to-background z-10" />
             <div
                id="tag-cloud-track"
                className="tag-cloud-track flex gap-4 animate-scroll w-max"
                style={{'--animation-duration': '20s', animationPlayState: paused ? 'paused' : undefined} as React.CSSProperties}
            >
                {tags.map((tag, index) => (
                    <button
                        key={`${tag.category}-${tag.name}-${index}`}
                        onClick={(e) => handleTagClick(e, tag.name, tag.category)}
                        className="flex-shrink-0 font-headline font-bold whitespace-nowrap text-foreground/70 hover:text-primary transition-colors duration-300 cursor-pointer bg-transparent border-none p-0"
                        style={{ fontSize: getFontSize(tag.count, maxCount) }}
                        disabled={isPending}
                    >
                        {CATEGORY_EMOJIS[tag.category] || CATEGORY_EMOJIS.default} #{tag.name}
                    </button>
                ))}
                <div className="tag-cloud-duplicates flex gap-4" aria-hidden="true">
                    {tags.map((tag, index) => (
                        <span
                            key={`${tag.category}-${tag.name}-duplicate-${index}`}
                            className="flex-shrink-0 font-headline font-bold whitespace-nowrap text-foreground/70"
                            style={{ fontSize: getFontSize(tag.count, maxCount) }}
                        >
                            {CATEGORY_EMOJIS[tag.category] || CATEGORY_EMOJIS.default} #{tag.name}
                        </span>
                    ))}
                </div>
            </div>
        </div>
    )
}
