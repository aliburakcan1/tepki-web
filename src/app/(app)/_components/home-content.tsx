'use client';

import { Logo } from "@/components/logo";
import { TagCloud } from "@/components/tag-cloud";
import { SearchHandler, SearchSortSelector } from "./search-handler";
import { useLanguage } from "@/context/language-provider";
import { Loader2 } from "lucide-react";
import { ReactNode } from "react";
import { VideoGrid } from "@/components/video-grid";
import { NavigationProvider, useNavigation } from "@/context/navigation-provider";
import type { Video } from "@/lib/types";

function HomeContentInner({ query, page, children, trending }: {
    query: string; page: number; children: ReactNode; trending: Video[];
}) {
    const { t } = useLanguage();
    const { isPending } = useNavigation();

    return (
        <div className="container max-w-screen-2xl mx-auto px-4 py-8">
            <section className="text-center my-12 flex flex-col items-center gap-6">
                <h1><Logo label={t.home.title} /><span className="sr-only"> — {t.home.heading}</span></h1>
                <p className="text-muted-foreground max-w-2xl">{t.home.subtitle}</p>
                <SearchHandler />
            </section>
            
            <TagCloud />

            {trending.length > 0 && (
                <section className="my-12" aria-labelledby="trending-heading">
                    <h2 id="trending-heading" className="text-3xl font-headline font-bold mb-6">
                        {t.home.trendingTitle}
                    </h2>
                    <VideoGrid videos={trending} isLoading={false} />
                </section>
            )}

            <section className="my-12">
                {query && (
                    <h2 className="text-3xl font-headline font-bold mb-8">
                        {t.home.resultsFor} &quot;{query}&quot;
                    </h2>
                )}
                {query && <SearchSortSelector />}
                {isPending ? (
                    <div className="space-y-8 animate-in fade-in duration-300">
                        <VideoGrid isLoading={true} videos={[]} />
                    </div>
                ) : (
                    children
                )}
            </section>
        </div>
    );
}

export function HomeContent({ query, page, children, trending = [] }: {
    query: string; page: number; children: ReactNode; trending?: Video[];
}) {
    return (
        <NavigationProvider>
            <HomeContentInner query={query} page={page} trending={trending}>
                {children}
            </HomeContentInner>
        </NavigationProvider>
    );
}
