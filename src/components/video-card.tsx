
'use client';

import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import type { Video } from "@/lib/types";
import { TwitterVideoEmbedMemo } from "./twitter-video-embed";
import { Button } from "./ui/button";
import { Download, Heart, Info, Share2 } from "lucide-react";
import { useFavorites } from "@/hooks/use-favorites";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/context/language-provider";
import Link from "next/link";
import { cn, createVideoSlug } from "@/lib/utils";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { CATEGORY_EMOJIS } from "@/lib/constants";
import { startTransition, useEffect, useState } from "react";
import { getDownloadLinkAction, getVideoDetailsAction } from "@/app/actions";
import { useActivityLogger } from "@/hooks/use-activity-logger";
import { SectionError } from "@/components/section-error";


export function VideoCard({ video, position }: { video: Video, position?: number }) {
    const { isFavorite, toggleFavorite } = useFavorites();
    const { toast } = useToast();
    const { t } = useLanguage();
    const { logClick } = useActivityLogger();
    const [fullVideoDetails, setFullVideoDetails] = useState<Video | null>(null);
    const [isLoadingDetails, setIsLoadingDetails] = useState(false);
    const [detailsError, setDetailsError] = useState(false);

    useEffect(() => {
        startTransition(() => {
            setFullVideoDetails(null);
            setIsLoadingDetails(false);
            setDetailsError(false);
        });
    }, [video.tweet_id]);

    const handleShare = () => {
        logClick('share_click', video.tweet_id, {
            source: 'video_card',
            position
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
            source: 'video_card',
            position
        });
        toast({
            title: t.videoCard.generatingDownload,
            description: t.videoCard.pleaseWait,
        });

        // Use the proxy route to download the video, bypassing Twitter's referrer check
        const downloadUrl = `/api/download?id=${encodeURIComponent(video.tweet_id)}&title=${encodeURIComponent(video.title)}`;

        // Create a temporary anchor element to trigger the download
        const link = document.createElement('a');
        link.href = downloadUrl;
        link.download = ''; // Let the server set the filename via Content-Disposition
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        toast({
            title: t.videoCard.downloadReady,
            description: t.videoCard.downloadReadyDesc,
        });
    }

    const handleInfoClick = async () => {
        logClick('info_click', video.tweet_id, {
            source: 'video_card',
            position
        });
        await loadDetails();
    }

    const displayVideo = fullVideoDetails || video;

    const handleFavoriteClick = () => {
        logClick('favorite_click', video.tweet_id, {
            source: 'video_card',
            action: isFavorite(video.id) ? 'remove' : 'add',
            position
        });
        toggleFavorite(video);
    };

    const handleVideoCardClick = () => {
        logClick('video_card_click', video.tweet_id, {
            source: 'video_card',
            position
        });
    };

    const loadDetails = async () => {
        if (!fullVideoDetails && !isLoadingDetails) {
            setIsLoadingDetails(true);
            setDetailsError(false);
            try {
                const details = await getVideoDetailsAction(video.tweet_id);
                setFullVideoDetails(details);
            } catch {
                setDetailsError(true);
            } finally {
                setIsLoadingDetails(false);
            }
        }
    };

    return (
        <Card className="w-full overflow-hidden flex flex-col transition-all duration-300 hover:shadow-lg hover:border-primary/50">
            <CardContent className="p-0">
                <TwitterVideoEmbedMemo tweetId={video.tweet_id} />
            </CardContent>
            <CardHeader className="p-4 flex-grow">
                <Link href={`/video/${createVideoSlug(video.title)}`} onClick={handleVideoCardClick}>
                    <CardTitle className="font-headline text-lg hover:text-primary transition-colors">{video.title}</CardTitle>
                </Link>
            </CardHeader>
            <CardFooter className="p-4 pt-0 flex justify-between items-center">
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

                    <AlertDialog>
                        <AlertDialogTrigger asChild>
                            <Button variant="ghost" size="icon" className="text-muted-foreground" aria-label={t.videoCard.moreInfo} onClick={handleInfoClick}>
                                <Info />
                            </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                            <AlertDialogHeader>
                                <AlertDialogTitle className="font-headline">{displayVideo.title}</AlertDialogTitle>
                                <AlertDialogDescription asChild>
                                    <div>
                                        {isLoadingDetails ? (
                                            <div className="mt-4 text-sm text-muted-foreground">{t.videoCard.loadingDetails}</div>
                                        ) : detailsError ? (
                                            <SectionError message={t.errors.detailsFailed} onRetry={() => void loadDetails()} />
                                        ) : (
                                            <div className="mt-4 text-sm space-y-2">
                                                {displayVideo.people && Array.isArray(displayVideo.people) && displayVideo.people.filter(p => p !== '-').length > 0 && (
                                                    <div>
                                                        <strong>{CATEGORY_EMOJIS.people} {t.videoDetail.people}:</strong> {displayVideo.people.filter(p => p !== '-').map((person, i) => (
                                                            <span key={person}>
                                                                <Link href={`/?query=${encodeURIComponent(person)}`} className="hover:text-primary hover:underline transition-colors">{person}</Link>
                                                                {i < displayVideo.people!.filter(p => p !== '-').length - 1 && ', '}
                                                            </span>
                                                        ))}
                                                    </div>
                                                )}
                                                {displayVideo.program && displayVideo.program.length > 0 && (
                                                    <div>
                                                        <strong>{CATEGORY_EMOJIS.program} {t.videoDetail.program}:</strong> {displayVideo.program.map((program, i) => (
                                                            <span key={program}><Link href={`/?query=${encodeURIComponent(program)}`} className="hover:text-primary hover:underline transition-colors">{program}</Link>{i < displayVideo.program!.length - 1 && ', '}</span>
                                                        ))}
                                                    </div>
                                                )}
                                                {displayVideo.music && Array.isArray(displayVideo.music) && displayVideo.music.filter(m => m !== '-').length > 0 && (
                                                    <div>
                                                        <strong>{CATEGORY_EMOJIS.music} {t.videoDetail.music}:</strong> {displayVideo.music.filter(m => m !== '-').map((song, i) => (
                                                            <span key={song}>
                                                                <Link href={`/?query=${encodeURIComponent(song)}`} className="hover:text-primary hover:underline transition-colors">{song}</Link>
                                                                {i < displayVideo.music!.filter(m => m !== '-').length - 1 && ', '}
                                                            </span>
                                                        ))}
                                                    </div>
                                                )}
                                                {displayVideo.animal && Array.isArray(displayVideo.animal) && displayVideo.animal.filter(a => a !== '-').length > 0 && (
                                                    <div>
                                                        <strong>{CATEGORY_EMOJIS.animal} {t.videoDetail.animal}:</strong> {displayVideo.animal.filter(a => a !== '-').map((animal, i) => (
                                                            <span key={animal}>
                                                                <Link href={`/?query=${encodeURIComponent(animal)}`} className="hover:text-primary hover:underline transition-colors">{animal}</Link>
                                                                {i < displayVideo.animal!.filter(a => a !== '-').length - 1 && ', '}
                                                            </span>
                                                        ))}
                                                    </div>
                                                )}
                                                {displayVideo.sport && Array.isArray(displayVideo.sport) && displayVideo.sport.filter(s => s !== '-').length > 0 && (
                                                    <div>
                                                        <strong>{CATEGORY_EMOJIS.sport} {t.videoDetail.sport}:</strong> {displayVideo.sport.filter(s => s !== '-').map((sport, i) => (
                                                            <span key={sport}>
                                                                <Link href={`/?query=${encodeURIComponent(sport)}`} className="hover:text-primary hover:underline transition-colors">{sport}</Link>
                                                                {i < displayVideo.sport!.filter(s => s !== '-').length - 1 && ', '}
                                                            </span>
                                                        ))}
                                                    </div>
                                                )}
                                                {displayVideo.art && displayVideo.art.length > 0 && (
                                                    <div>
                                                        <strong>{CATEGORY_EMOJIS.art} {t.videoDetail.art}:</strong> {displayVideo.art.map((art, i) => (
                                                            <span key={art}><Link href={`/?query=${encodeURIComponent(art)}`} className="hover:text-primary hover:underline transition-colors">{art}</Link>{i < displayVideo.art!.length - 1 && ', '}</span>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                                <AlertDialogAction>{t.videoCard.close}</AlertDialogAction>
                            </AlertDialogFooter>
                        </AlertDialogContent>
                    </AlertDialog>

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
