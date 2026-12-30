'use client';

import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { TwitterVideoEmbedMemo } from "@/components/twitter-video-embed";
import { useLanguage } from "@/context/language-provider";
import { useFavorites } from "@/hooks/use-favorites";
import { useVideoActions } from "@/hooks/use-video-actions";
import { useActivityLogger } from "@/hooks/use-activity-logger";
import { Download, Heart, Share2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Video } from "@/lib/types";
import { SoundStickerButton } from "@/components/sound-sticker-button";

interface VideoEmbedProps {
    video: Video;
}

export function VideoEmbed({ video }: VideoEmbedProps) {
    const { t } = useLanguage();
    const { isFavorite, favoritesPending, toggleFavorite } = useFavorites();
    const { logClick } = useActivityLogger();
    const { handleShare, handleDownload } = useVideoActions(video, { source: 'video_detail' });

    const handleFavoriteClick = () => {
        logClick('favorite_click', video.tweet_id, {
            source: 'video_detail',
            action: isFavorite(video.id) ? 'remove' : 'add',
        });
        toggleFavorite(video);
    };

    return (
        <Card className="overflow-hidden">
            <CardContent className="p-0">
                <TwitterVideoEmbedMemo tweetId={video.tweet_id} title={video.title} source="video_detail" />
            </CardContent>
            <CardFooter className="p-4 flex flex-wrap gap-y-2 justify-between items-center">
                <SoundStickerButton video={video} />
                <div className="flex gap-1">
                    <Button
                        variant="ghost"
                        size="icon"
                        className={cn("text-muted-foreground", isFavorite(video.id) && "text-primary hover:text-primary")}
                        onClick={handleFavoriteClick}
                        aria-busy={favoritesPending}
                        aria-label={isFavorite(video.id) ? t.videoCard.removeFromFavorites : t.videoCard.addToFavorites}
                    >
                        <Heart className={cn(isFavorite(video.id) && "fill-current")} />
                    </Button>
                </div>
                <div className="flex gap-1">
                    <Button variant="ghost" size="icon" className="text-muted-foreground" onClick={handleShare} aria-label={t.videoCard.share}>
                        <Share2 />
                    </Button>
                    <Button variant="ghost" size="icon" className="text-muted-foreground" onClick={handleDownload} aria-label={t.videoCard.download}>
                        <Download />
                    </Button>
                </div>
            </CardFooter>
        </Card>
    );
}
