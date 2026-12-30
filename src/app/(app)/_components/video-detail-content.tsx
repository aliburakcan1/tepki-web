'use client';

import { useLanguage } from "@/context/language-provider";
import { ReactNode } from "react";
import { TwitterVideoEmbedMemo } from "@/components/twitter-video-embed";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";
import { CATEGORY_EMOJIS } from "@/lib/constants";
import type { Video } from "@/lib/types";
import { useActivityLogger } from "@/hooks/use-activity-logger";

export function VideoDetailContent({ video, children }: { video: Video; children: ReactNode }) {
    const { t } = useLanguage();
    const { logClick } = useActivityLogger();

    const handleTagClick = (tag: string) => {
        logClick('tag_click', video.tweet_id, {
            tag,
            source: 'video_detail'
        });
    };

    return (
        <div className="container max-w-screen-2xl mx-auto px-4 py-8">
            <div className="max-w-4xl mx-auto mb-12">
                {/* Title and metadata shown FIRST for instant display */}
                <div className="mb-4">
                    <h1 className="text-3xl font-headline font-bold">{video.title}</h1>

                    {/* Video metadata section */}
                    <div className="mt-4 space-y-2 text-sm">
                        {video.people && Array.isArray(video.people) && video.people.filter(p => p !== '-').length > 0 && (
                            <div>
                                <strong>{CATEGORY_EMOJIS.people} {t.videoDetail.people}:</strong> {video.people.filter(p => p !== '-').join(', ')}
                            </div>
                        )}
                        {video.program && video.program.length > 0 && (
                            <div>
                                <strong>{CATEGORY_EMOJIS.program} {t.videoDetail.program}:</strong> {video.program.join(', ')}
                            </div>
                        )}
                        {video.music && Array.isArray(video.music) && video.music.filter(m => m !== '-').length > 0 && (
                            <div>
                                <strong>{CATEGORY_EMOJIS.music} {t.videoDetail.music}:</strong> {video.music.filter(m => m !== '-').join(', ')}
                            </div>
                        )}
                        {video.animal && Array.isArray(video.animal) && video.animal.filter(a => a !== '-').length > 0 && (
                            <div>
                                <strong>{CATEGORY_EMOJIS.animal} {t.videoDetail.animal}:</strong> {video.animal.filter(a => a !== '-').join(', ')}
                            </div>
                        )}
                        {video.sport && Array.isArray(video.sport) && video.sport.filter(s => s !== '-').length > 0 && (
                            <div>
                                <strong>{CATEGORY_EMOJIS.sport} {t.videoDetail.sport}:</strong> {video.sport.filter(s => s !== '-').join(', ')}
                            </div>
                        )}
                        {video.art && video.art.length > 0 && (
                            <div>
                                <strong>{CATEGORY_EMOJIS.art} {t.videoDetail.art}:</strong> {video.art.join(', ')}
                            </div>
                        )}
                    </div>

                    <div className="flex flex-wrap gap-2 mt-4">
                        {video.tags?.map(tag => (
                            <Link href={`/?query=${tag}`} key={tag} onClick={() => handleTagClick(tag)}>
                                <Badge variant="secondary" className="hover:bg-primary hover:text-primary-foreground transition-colors">#{tag}</Badge>
                            </Link>
                        ))}
                    </div>
                </div>

                {/* Video player loads after title/metadata are visible */}
                <div className="bg-card rounded-lg overflow-hidden shadow-lg">
                    <TwitterVideoEmbedMemo tweetId={video.tweet_id} title={video.title} source="video_detail" />
                </div>
            </div>

            <div className="mt-12">
                <h2 className="text-2xl font-headline font-bold mb-6">{t.videoDetail.similarVideos}</h2>
                {children}
            </div>
        </div>
    );
}
