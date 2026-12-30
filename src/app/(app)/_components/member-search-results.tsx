"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { z } from "zod";
import { Pagination } from "@/components/pagination";
import { VideoGrid } from "@/components/video-grid";
import { useAuth } from "@/context/auth-provider";
import { useLanguage } from "@/context/language-provider";
import { auth } from "@/lib/firebase";
import { readSearchFilters, resetSearchPage } from "@/lib/search-filters";
import { FilteredEmptyState } from "./search-filters";

const memberRanking = z.discriminatedUnion("status", [
    z.object({
        status: z.literal("applied"),
        snapshot: z.string().regex(/^[a-f0-9]{32}$/),
        has_more: z.boolean(),
        videos: z.array(z.object({
            tweet_id: z.string(), title: z.string(), url: z.string(),
            author_username: z.string().nullable().optional(),
            people: z.array(z.string()), program: z.array(z.string()), sport: z.array(z.string()),
        })),
    }),
    z.object({ status: z.enum(["standard", "expired"]) }),
]);

export function MemberSearchResults({ query, page, filterKey, snapshot, children }: {
    query: string; page: number; filterKey: string; snapshot: string | null; children: ReactNode;
}) {
    const { user, loading } = useAuth();
    const { t } = useLanguage();
    const params = useSearchParams();
    const uid = !loading && user && !user.isAnonymous ? user.uid : null;
    const key = JSON.stringify([uid, query, page, filterKey, snapshot]);
    const [result, setResult] = useState<{ key: string; data: z.infer<typeof memberRanking> } | null>(null);

    useEffect(() => {
        const firebaseUser = auth.currentUser;
        if (!uid || firebaseUser?.uid !== uid || firebaseUser.isAnonymous) return;
        const controller = new AbortController();
        const load = async () => {
            const token = await firebaseUser.getIdToken();
            if (controller.signal.aborted || auth.currentUser?.uid !== uid) return;
            const filters = readSearchFilters(new URLSearchParams(filterKey));
            const response = await fetch("/api/search/member", {
                method: "POST",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
                body: JSON.stringify({ query, page, limit: 12, filters, snapshot }),
                cache: "no-store",
                signal: AbortSignal.any([controller.signal, AbortSignal.timeout(9_000)]),
            });
            if (!response.ok) throw new Error(`Member ranking HTTP ${response.status}`);
            const data = memberRanking.parse(await response.json());
            if (!controller.signal.aborted && auth.currentUser?.uid === uid) setResult({ key, data });
        };
        load().catch((error: unknown) => {
            if (controller.signal.aborted || auth.currentUser?.uid !== uid) return;
            console.warn("Member ranking unavailable", error instanceof Error ? error.name : "Unknown error");
            setResult({ key, data: { status: snapshot ? "expired" : "standard" } });
        });
        return () => controller.abort();
    }, [key, uid, query, page, filterKey, snapshot]);

    const data = uid && result?.key === key ? result.data : null;
    // Later ranked pages must not flash the standard order, which differs from the snapshot.
    if (uid && !data && snapshot) return <VideoGrid isLoading videos={[]} />;
    if (data?.status === "applied") {
        return <>
            {!data.videos.length && filterKey ? <FilteredEmptyState /> :
                <VideoGrid videos={data.videos.map(video => ({ ...video, id: video.tweet_id }))} />}
            {(data.has_more || page > 1) &&
                <Pagination currentPage={page} hasMore={data.has_more} rankingSnapshot={data.snapshot} />}
        </>;
    }
    if (data && (data.status === "expired" || snapshot)) {
        const firstPage = resetSearchPage(new URLSearchParams(params.toString()));
        return <p role="status" className="text-sm text-muted-foreground">
            {t.search.rankingExpired}{" "}
            <Link href={`/?${firstPage}`} className="underline">{t.search.restartRanking}</Link>
        </p>;
    }
    // Keep standard results on screen while the first ranked page loads.
    return <>
        {data && <p role="status" className="mb-3 text-sm text-muted-foreground">{t.search.standardRanking}</p>}
        {children}
    </>;
}
