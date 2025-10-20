'use client'

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";

export function SearchHandler() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const [query, setQuery] = useState(searchParams.get('query') || '');

    useEffect(() => {
        setQuery(searchParams.get('query') || '');
    }, [searchParams]);

    const handleSearch = (e: FormEvent) => {
        e.preventDefault();
        if (query) {
            router.push(`/?query=${encodeURIComponent(query)}`);
        } else {
            router.push('/');
        }
    };

    return (
        <form onSubmit={handleSearch} className="w-full max-w-2xl flex items-center space-x-2">
            <Input
                type="search"
                placeholder="Search for videos by title or #tag..."
                className="flex-1 text-lg p-6 bg-card"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
            />
            <Button type="submit" size="lg" className="p-6">
                <Search className="h-6 w-6" />
                <span className="sr-only">Search</span>
            </Button>
        </form>
    );
}
