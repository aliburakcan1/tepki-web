'use client'

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search, Loader2 } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { useLanguage } from "@/context/language-provider";
import { useActivityLogger } from "@/hooks/use-activity-logger";
import { useNavigation } from "@/context/navigation-provider";
import { parseSearchSort } from "@/lib/search-sort";
import { Label } from "@/components/ui/label";
import { FILTER_FIELDS } from "@/lib/search-filters";

export function SearchHandler() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const { t } = useLanguage();
    const { logClick } = useActivityLogger();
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

    const handleSearch = (e: FormEvent) => {
        e.preventDefault();
        
        // Navigate immediately without waiting for logging
        startTransition(() => {
            const params = new URLSearchParams(searchParams.toString());
            params.delete('page');
            params.set('sort', sort);
            if (query) params.set('query', query);
            else params.delete('query');
            if (query || FILTER_FIELDS.some(field => params.getAll(field).length)) {
                router.push(`/?${params.toString()}`);
            } else {
                router.push('/');
            }
        });
        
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
        <form role="search" aria-label={t.search.search} onSubmit={handleSearch} className="w-full min-w-0 flex-1 flex items-center space-x-2">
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
    );
}

export function SearchSortSelector() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const { t } = useLanguage();
    const { logClick } = useActivityLogger();
    const { isPending, startTransition } = useNavigation();
    const sort = parseSearchSort(searchParams.get('sort') ?? undefined);
    return (
        <div className="mb-6 flex flex-wrap items-center gap-3">
            <Label htmlFor="search-sort">{t.search.sort}</Label>
            <select id="search-sort" value={sort} disabled={isPending}
                className="rounded-md border bg-card px-3 py-2 text-sm"
                onChange={event => {
                    const next = parseSearchSort(event.target.value);
                    const params = new URLSearchParams(searchParams.toString());
                    params.set('sort', next);
                    params.delete('page');
                    startTransition(() => router.push(`/?${params.toString()}`));
                    logClick('search_submit', undefined, { query: params.get('query'), sort: next, source: 'sort_selector' });
                }}>
                <option value="relevance">{t.search.relevance}</option>
                <option value="newest">{t.search.newest}</option>
                <option value="popular">{t.search.popular}</option>
            </select>
        </div>
    );
}
