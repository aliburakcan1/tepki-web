'use client';

import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { TwitterVideoEmbedMemo } from "@/components/twitter-video-embed";
import { useLanguage } from "@/context/language-provider";
import { useFavorites } from "@/hooks/use-favorites";
import { useToast } from "@/hooks/use-toast";
import { useActivityLogger } from "@/hooks/use-activity-logger";
import { Download, Heart, Share2 } from "lucide-react";
import { cn, createVideoSlug } from "@/lib/utils";
import type { Video } from "@/lib/types";

interface VideoEmbedProps {
    video: Video;
}

export function VideoEmbed({ video }: VideoEmbedProps) {
    const { t } = useLanguage();
    const { isFavorite, favoritesPending, toggleFavorite } = useFavorites();
    const { toast } = useToast();
    const { logClick } = useActivityLogger();

    const handleShare = () => {
        logClick('share_click', video.tweet_id, {
            source: 'video_detail',
        });
        const videoUrl = `${window.location.origin}/video/${createVideoSlug(video.title)}`;
        navigator.clipboard.writeText(videoUrl);
        toast({
            title: t.videoCard.linkCopied,
            description: t.videoCard.linkCopiedDesc,
        });
    };

    const handleDownload = async () => {
        logClick('download_click', video.tweet_id, {
            source: 'video_detail',
        });
        toast({
            title: t.videoCard.generatingDownload,
            description: t.videoCard.pleaseWait,
        });

        const downloadUrl = `/api/download?id=${encodeURIComponent(video.tweet_id)}&title=${encodeURIComponent(video.title)}`;
        const link = document.createElement('a');
        link.href = downloadUrl;
        link.download = '';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        toast({
            title: t.videoCard.downloadReady,
            description: t.videoCard.downloadReadyDesc,
        });
    };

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
                <TwitterVideoEmbedMemo tweetId={video.tweet_id} title={video.title} />
            </CardContent>
            <CardFooter className="p-4 flex justify-between items-center">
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
