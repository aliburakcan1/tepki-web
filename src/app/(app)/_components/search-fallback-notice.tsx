'use client';

import { useLanguage } from "@/context/language-provider";

export function SearchFallbackNotice({ fallbackUsed }: { fallbackUsed: boolean }) {
    const { t } = useLanguage();

    if (!fallbackUsed) {
        return null;
    }

    return (
        <p role="status" className="mb-6 text-sm text-muted-foreground">
            {t.search.keywordFallback}
        </p>
    );
}
