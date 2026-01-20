'use client';

import type { Video } from "@/lib/types";
import { CATEGORY_EMOJIS } from "@/lib/constants";

interface VideoDetailHeaderProps {
    video: Video;
}

export function VideoDetailHeader({ video }: VideoDetailHeaderProps) {
    return (
        <>
            <h1 className="font-headline text-2xl md:text-3xl font-bold mb-4">{video.title}</h1>

            {/* Video Metadata */}
            <div className="flex flex-wrap gap-2 mb-4 text-sm text-muted-foreground">
                {video.people && video.people.filter(p => p !== '-').length > 0 && (
                    <span>{CATEGORY_EMOJIS.people} {video.people.filter(p => p !== '-').join(', ')}</span>
                )}
                {video.program && video.program !== '-' && (
                    <span>{CATEGORY_EMOJIS.program} {video.program}</span>
                )}
                {video.music && video.music.filter(m => m !== '-').length > 0 && (
                    <span>{CATEGORY_EMOJIS.music} {video.music.filter(m => m !== '-').join(', ')}</span>
                )}
                {video.animal && video.animal.filter(a => a !== '-').length > 0 && (
                    <span>{CATEGORY_EMOJIS.animal} {video.animal.filter(a => a !== '-').join(', ')}</span>
                )}
                {video.sport && video.sport.filter(s => s !== '-').length > 0 && (
                    <span>{CATEGORY_EMOJIS.sport} {video.sport.filter(s => s !== '-').join(', ')}</span>
                )}
            </div>

            {/* Tags */}
            {video.tags && video.tags.length > 0 && (
                <div className="flex flex-wrap gap-2 mb-4">
                    {video.tags.map((tag, index) => (
                        <span
                            key={index}
                            className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-primary/10 text-primary"
                        >
                            {tag}
                        </span>
                    ))}
                </div>
            )}
        </>
    );
}
