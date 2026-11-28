'use client';

import { useLanguage } from "@/context/language-provider";

export function SearchFallbackNotice({ fallbackUsed, candidateLimit }: { fallbackUsed: boolean; candidateLimit?: number | null }) {
    const { t } = useLanguage();

    if (!fallbackUsed && !candidateLimit) {
        return null;
    }

    return (
        <div className="mb-6 space-y-2 text-sm text-muted-foreground">
            {fallbackUsed && <p role="status">{t.search.keywordFallback}</p>}
            {candidateLimit && <p>{t.search.candidateWindow.replace('{limit}', String(candidateLimit))}</p>}
        </div>
    );
}
