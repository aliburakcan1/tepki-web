'use client';

import { Logo } from "@/components/logo";
import { TagCloud } from "@/components/tag-cloud";
import { SearchHandler } from "./search-handler";
import { useLanguage } from "@/context/language-provider";
import { Loader2 } from "lucide-react";
import { ReactNode } from "react";

export function HomeContent({ query, page, children }: { query: string; page: number; children: ReactNode }) {
    const { t } = useLanguage();

    return (
        <div className="container max-w-screen-2xl mx-auto px-4 py-8">
            <section className="text-center my-12 flex flex-col items-center gap-6">
                <Logo />
                <p className="text-muted-foreground max-w-2xl">{t.home.subtitle}</p>
                <SearchHandler />
            </section>
            
            <TagCloud />

            <section className="my-12">
                {query && (
                    <h2 className="text-3xl font-headline font-bold mb-8">
                        {t.home.resultsFor} &quot;{query}&quot;
                    </h2>
                )}
                {children}
            </section>
        </div>
    );
}
