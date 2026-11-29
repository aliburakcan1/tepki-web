'use client';

import { useLanguage } from "@/context/language-provider";

export function SearchFallbackNotice({ fallbackUsed }: { fallbackUsed: boolean }) {
    const { t } = useLanguage();

    if (!fallbackUsed) {
        return null;
    }

    return (
        <div className="mb-6 space-y-2 text-sm text-muted-foreground">
            <p role="status">{t.search.keywordFallback}</p>
        </div>
    );
}
