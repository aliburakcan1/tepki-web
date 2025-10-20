
'use client';

import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import type { Video } from "@/lib/types";
import { TwitterVideoEmbedMemo } from "./twitter-video-embed";
import { Button } from "./ui/button";
import { Download, Heart, Info, Share2 } from "lucide-react";
import { useFavorites } from "@/hooks/use-favorites";
import { useToast } from "@/hooks/use-toast";
import Link from "next/link";
import { cn } from "@/lib/utils";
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
import { getDownloadLink } from "@/lib/api";


export function VideoCard({ video }: { video: Video }) {
    const { isFavorite, toggleFavorite } = useFavorites();
    const { toast } = useToast();

    const handleShare = () => {
        const videoUrl = `${window.location.origin}/video/${video.id}`;
        navigator.clipboard.writeText(videoUrl);
        toast({
            title: "Link Copied!",
            description: "Video link has been copied to your clipboard.",
        });
    };

    const handleDownload = async () => {
        toast({
            title: "Generating Download Link...",
            description: "Please wait.",
        });
        const link = await getDownloadLink(video.tweet_id);
        if (link) {
            window.open(link, '_blank');
            toast({
                title: "Download Ready",
                description: "Your download will begin shortly.",
            });
        } else {
             toast({
                title: "Download Failed",
                description: "Could not get a download link for this video.",
                variant: 'destructive'
            });
        }
    }

    return (
        <Card className="w-full overflow-hidden flex flex-col transition-all duration-300 hover:shadow-lg hover:border-primary/50">
            <CardContent className="p-0">
                <TwitterVideoEmbedMemo tweetId={video.tweet_id} />
            </CardContent>
            <CardHeader className="p-4 flex-grow">
                 <Link href={`/video/${video.id}`}>
                    <CardTitle className="font-headline text-lg hover:text-primary transition-colors">{video.title}</CardTitle>
                 </Link>
            </CardHeader>
            <CardFooter className="p-4 pt-0 flex justify-between items-center">
                <div className="flex gap-1">
                    <Button
                        variant="ghost"
                        size="icon"
                        className={cn("text-muted-foreground", isFavorite(video.id) && "text-primary hover:text-primary")}
                        onClick={() => toggleFavorite(video)}
                        aria-label={isFavorite(video.id) ? 'Remove from favorites' : 'Add to favorites'}
                    >
                        <Heart className={cn(isFavorite(video.id) && "fill-current")} />
                    </Button>

                    <AlertDialog>
                        <AlertDialogTrigger asChild>
                            <Button variant="ghost" size="icon" className="text-muted-foreground" aria-label="More info">
                                <Info />
                            </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                            <AlertDialogHeader>
                            <AlertDialogTitle className="font-headline">{video.title}</AlertDialogTitle>
                            <AlertDialogDescription asChild>
                                <div>
                                    <div className="mt-2">{video.description}</div>
                                    <div className="mt-4 text-sm space-y-1">
                                        {video.author && <div><strong>Author:</strong> {video.author}</div>}
                                        {video.duration && <div><strong>Duration:</strong> {video.duration}</div>}
                                        {typeof video.views === 'number' && <div><strong>Views:</strong> {video.views.toLocaleString()}</div>}
                                        {video.added_at && <div><strong>Added:</strong> {new Date(video.added_at).toLocaleDateString()}</div>}
                                        <div className="flex flex-wrap gap-2 mt-2">
                                            {video.tags?.map(tag => (
                                                <span key={tag} className="px-2 py-1 bg-secondary text-secondary-foreground rounded-full text-xs">#{tag}</span>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                            <AlertDialogAction>Close</AlertDialogAction>
                            </AlertDialogFooter>
                        </AlertDialogContent>
                    </AlertDialog>

                </div>
                <div className="flex gap-1">
                    <Button variant="ghost" size="icon" className="text-muted-foreground" onClick={handleShare} aria-label="Share video">
                        <Share2 />
                    </Button>
                    <Button variant="ghost" size="icon" className="text-muted-foreground" onClick={handleDownload} aria-label="Download video">
                        <Download />
                    </Button>
                </div>
            </CardFooter>
        </Card>
    );
}
