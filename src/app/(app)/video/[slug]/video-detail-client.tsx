'use client';

import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { TwitterVideoEmbedMemo } from "@/components/twitter-video-embed";
import { VideoCard } from "@/components/video-card";
import { useLanguage } from "@/context/language-provider";
import { useFavorites } from "@/hooks/use-favorites";
import { useToast } from "@/hooks/use-toast";
import { useActivityLogger } from "@/hooks/use-activity-logger";
import { Download, Heart, Share2 } from "lucide-react";
import { cn, createVideoSlug } from "@/lib/utils";
import { CATEGORY_EMOJIS } from "@/lib/constants";
import type { Video } from "@/lib/types";
import Link from "next/link";

interface VideoDetailClientProps {
    video: Video;
    similarVideos: Video[];
}

export function VideoDetailClient({ video, similarVideos }: VideoDetailClientProps) {
    const { t } = useLanguage();
    const { isFavorite, toggleFavorite } = useFavorites();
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
        <div className="container max-w-screen-2xl mx-auto px-4 py-8 animate-in fade-in duration-200">
            {/* Main Video Section */}
            <div className="max-w-4xl mx-auto mb-12">
                <h1 className="font-headline text-2xl md:text-3xl font-bold mb-4">{video.title}</h1>

                {/* Video Metadata */}
                <div className="flex flex-wrap gap-2 mb-4 text-sm text-muted-foreground">
                    {video.people && video.people.filter(p => p !== '-').length > 0 && (
                        <span>{CATEGORY_EMOJIS.people} {video.people.filter(p => p !== '-').map((person, i) => (
                            <span key={person}>
                                <Link href={`/?query=${encodeURIComponent(person)}`} className="hover:text-primary hover:underline transition-colors">{person}</Link>
                                {i < video.people!.filter(p => p !== '-').length - 1 && ', '}
                            </span>
                        ))}</span>
                    )}
                    {video.program && video.program.length > 0 && (
                        <span>{CATEGORY_EMOJIS.program} {video.program.map((program, i) => (
                            <span key={program}><Link href={`/?query=${encodeURIComponent(program)}`} className="hover:text-primary hover:underline transition-colors">{program}</Link>{i < video.program!.length - 1 && ', '}</span>
                        ))}</span>
                    )}
                    {video.music && video.music.filter(m => m !== '-').length > 0 && (
                        <span>{CATEGORY_EMOJIS.music} {video.music.filter(m => m !== '-').map((song, i) => (
                            <span key={song}>
                                <Link href={`/?query=${encodeURIComponent(song)}`} className="hover:text-primary hover:underline transition-colors">{song}</Link>
                                {i < video.music!.filter(m => m !== '-').length - 1 && ', '}
                            </span>
                        ))}</span>
                    )}
                    {video.animal && video.animal.filter(a => a !== '-').length > 0 && (
                        <span>{CATEGORY_EMOJIS.animal} {video.animal.filter(a => a !== '-').map((animal, i) => (
                            <span key={animal}>
                                <Link href={`/?query=${encodeURIComponent(animal)}`} className="hover:text-primary hover:underline transition-colors">{animal}</Link>
                                {i < video.animal!.filter(a => a !== '-').length - 1 && ', '}
                            </span>
                        ))}</span>
                    )}
                    {video.sport && video.sport.filter(s => s !== '-').length > 0 && (
                        <span>{CATEGORY_EMOJIS.sport} {video.sport.filter(s => s !== '-').map((sport, i) => (
                            <span key={sport}>
                                <Link href={`/?query=${encodeURIComponent(sport)}`} className="hover:text-primary hover:underline transition-colors">{sport}</Link>
                                {i < video.sport!.filter(s => s !== '-').length - 1 && ', '}
                            </span>
                        ))}</span>
                    )}
                    {video.art && video.art.length > 0 && (
                        <span>{CATEGORY_EMOJIS.art} {video.art.map((art, i) => (
                            <span key={art}><Link href={`/?query=${encodeURIComponent(art)}`} className="hover:text-primary hover:underline transition-colors">{art}</Link>{i < video.art!.length - 1 && ', '}</span>
                        ))}</span>
                    )}
                </div>

                {/* Tags */}
                {video.tags && video.tags.length > 0 && (
                    <div className="flex flex-wrap gap-2 mb-4">
                        {video.tags.map((tag, index) => (
                            <Link
                                key={index}
                                href={`/?query=${encodeURIComponent(tag)}`}
                                className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-primary/10 text-primary hover:bg-primary/20 transition-colors"
                            >
                                {tag}
                            </Link>
                        ))}
                    </div>
                )}

                {/* Video Player */}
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
            </div>

            {/* Similar Videos Section */}
            {similarVideos.length > 0 && (
                <div className="mt-12">
                    <h2 className="font-headline text-xl md:text-2xl font-bold mb-6">
                        {t.videoDetail?.similarVideos || 'Similar Videos'}
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                        {similarVideos.map((similarVideo, index) => (
                            <VideoCard key={similarVideo.tweet_id} video={similarVideo} position={index} />
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
