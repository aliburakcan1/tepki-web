'use client'

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search, Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, useEffect, useState, type ReactNode } from "react";
import { useLanguage } from "@/context/language-provider";
import { useActivityLogger } from "@/hooks/use-activity-logger";
import { track } from "@/lib/analytics";
import { useNavigation } from "@/context/navigation-provider";
import { useAuth } from "@/context/auth-provider";
import { parseSearchSort } from "@/lib/search-sort";
import { FILTER_FIELDS, resetSearchPage } from "@/lib/search-filters";

export function SearchHandler({ memberRankingEnabled, children }: {
    memberRankingEnabled: boolean; children: ReactNode;
}) {
    const router = useRouter();
    const searchParams = useSearchParams();
    const { t } = useLanguage();
    const { logClick } = useActivityLogger();
    const { user, loading } = useAuth();
    const [query, setQuery] = useState(() => searchParams.get('query') || '');
    const { isPending, startTransition } = useNavigation();
    const sort = parseSearchSort(searchParams.get('sort') ?? undefined);

    useEffect(() => {
        const paramsQuery = searchParams.get('query') || '';
        Promise.resolve().then(() => {
            startTransition(() => {
                setQuery((prev) => (prev === paramsQuery ? prev : paramsQuery));
            });
        });
    }, [searchParams, startTransition]);

    const searchDestination = () => {
        const params = resetSearchPage(new URLSearchParams(searchParams.toString()));
        params.set('sort', sort);
        if (query) params.set('query', query);
        else params.delete('query');
        return query || FILTER_FIELDS.some(field => params.getAll(field).length) ? `/?${params}` : '/';
    };

    const handleSearch = (e: FormEvent) => {
        e.preventDefault();
        
        // Navigate immediately without waiting for logging
        startTransition(() => router.push(searchDestination()));
        
        // Log asynchronously after navigation starts (fire and forget)
        if (query) {
            logClick('search_submit', undefined, { 
                query,
                sort,
                source: 'search_bar'
            });
        }
    };

    return (
        <div className="w-full max-w-2xl text-left">
            <div className="flex flex-col items-end gap-2 sm:flex-row sm:items-center">
                <form role="search" aria-label={t.search.search} onSubmit={handleSearch}
                    className="flex w-full min-w-0 flex-1 items-center gap-2">
                    <Input
                        type="search"
                        aria-label={t.search.searchInput}
                        placeholder={t.search.placeholder}
                        className="min-w-0 flex-1 text-lg p-6 bg-card"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        disabled={isPending}
                    />
                    <Button type="submit" size="lg" className="p-6" disabled={isPending}>
                        {isPending ? (
                            <Loader2 className="h-6 w-6 animate-spin" />
                        ) : (
                            <Search className="h-6 w-6" />
                        )}
                        <span className="sr-only">{t.search.search}</span>
                    </Button>
                </form>
                {children}
            </div>
            {memberRankingEnabled && <p className="mt-1 min-h-4 text-xs text-muted-foreground">
                {!loading && (user && !user.isAnonymous ? t.search.memberRankingEnabled : <>
                    {t.search.memberRanking}{" "}
                    <Link href={`/signup?next=${encodeURIComponent(searchDestination())}`}
                        onClick={() => track("join_click", { source: "member_search" })}
                        className="font-medium text-primary underline">{t.search.joinForRanking}</Link>
                </>)}
            </p>}
        </div>
    );
}
