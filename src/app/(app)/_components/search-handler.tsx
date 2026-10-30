'use client'

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search, Loader2 } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { useLanguage } from "@/context/language-provider";
import { useActivityLogger } from "@/hooks/use-activity-logger";
import { useNavigation } from "@/context/navigation-provider";

export function SearchHandler() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const { t } = useLanguage();
    const { logClick } = useActivityLogger();
    const [query, setQuery] = useState(() => searchParams.get('query') || '');
    const { isPending, startTransition } = useNavigation();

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
            if (query) {
                router.push(`/?query=${encodeURIComponent(query)}`);
            } else {
                router.push('/');
            }
        });
        
        // Log asynchronously after navigation starts (fire and forget)
        if (query) {
            logClick('search_submit', undefined, { 
                query,
                source: 'search_bar'
            });
        }
    };

    return (
        <form role="search" aria-label={t.search.search} onSubmit={handleSearch} className="w-full max-w-2xl flex items-center space-x-2">
            <Input
                type="search"
                aria-label={t.search.searchInput}
                placeholder={t.search.placeholder}
                className="flex-1 text-lg p-6 bg-card"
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
