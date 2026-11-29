'use client';

import type { Video } from "@/lib/types";
import { CATEGORY_EMOJIS } from "@/lib/constants";
import Link from "next/link";
import { useLanguage } from "@/context/language-provider";
import { useAuth } from "@/context/auth-provider";
import { filterHref } from "@/lib/search-filters";

interface VideoDetailHeaderProps {
    video: Video;
}

export function VideoDetailHeader({ video }: VideoDetailHeaderProps) {
    const { t } = useLanguage();
    const { user, loading, isAdmin } = useAuth();
    return (
        <>
            <h1 className="font-headline text-2xl md:text-3xl font-bold mb-4">{video.title}</h1>
            {user && !loading && isAdmin && <Link href={`/annotate/${video.tweet_id}`} className="inline-block text-sm text-primary underline mb-4">
                {t.annotation.startRevision}
            </Link>}

            {/* Video Metadata */}
            <div className="flex flex-wrap gap-2 mb-4 text-sm text-muted-foreground">
                {typeof video.author_username === 'string' && /^[A-Za-z0-9_]{1,15}(?![\s\S])/.test(video.author_username) && (
                    <span>{t.videoDetail.sourceAccount}:{' '}
                        <a href={`https://x.com/${video.author_username}`} target="_blank" rel="noopener nofollow" className="hover:text-primary hover:underline transition-colors">
                            @{video.author_username}
                        </a>
                    </span>
                )}
                {video.people && video.people.filter(p => p !== '-').length > 0 && (
                    <span>{CATEGORY_EMOJIS.people} {video.people.filter(p => p !== '-').map((person, i) => (
                        <span key={person}>
                            <Link href={filterHref('people', person)} className="hover:text-primary hover:underline transition-colors">{person}</Link>
                            {i < video.people!.filter(p => p !== '-').length - 1 && ', '}
                        </span>
                    ))}</span>
                )}
                {video.program && video.program.length > 0 && (
                    <span>{CATEGORY_EMOJIS.program} {video.program.map((program, i) => (
                        <span key={program}><Link href={filterHref('program', program)} className="hover:text-primary hover:underline transition-colors">{program}</Link>{i < video.program!.length - 1 && ', '}</span>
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
                            <Link href={filterHref('sport', sport)} className="hover:text-primary hover:underline transition-colors">{sport}</Link>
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
        </>
    );
}
