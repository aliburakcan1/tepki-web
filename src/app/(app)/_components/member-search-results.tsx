"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Sparkles } from "lucide-react";
import { z } from "zod";
import { Pagination } from "@/components/pagination";
import { VideoGrid } from "@/components/video-grid";
import { useAuth } from "@/context/auth-provider";
import { useLanguage } from "@/context/language-provider";
import { auth } from "@/lib/firebase";
import { cn } from "@/lib/utils";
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

type CardPositions = Map<string, { x: number; y: number }>;

function cardPositions(container: HTMLElement | null) {
    const cards = container?.querySelectorAll<HTMLElement>("[data-video-id]") ?? [];
    return new Map(Array.from(cards, card => {
        const { left, top } = card.getBoundingClientRect();
        return [card.dataset.videoId!, { x: left + window.scrollX, y: top + window.scrollY }];
    }));
}

/** Slides cards from their standard-order positions into the ranked ones; newcomers fade in. */
function slideCards(container: HTMLElement | null, previous: CardPositions) {
    if (!previous.size || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const current = cardPositions(container);
    container?.querySelectorAll<HTMLElement>("[data-video-id]").forEach(card => {
        const from = previous.get(card.dataset.videoId!);
        const to = current.get(card.dataset.videoId!)!;
        card.animate(from
            ? [{ transform: `translate(${from.x - to.x}px, ${from.y - to.y}px)` }, { transform: "none" }]
            : [{ opacity: 0, transform: "scale(0.95)" }, { opacity: 1, transform: "none" }],
        { duration: 900, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
    });
}

export function MemberSearchResults({ query, page, filterKey, snapshot, children }: {
    query: string; page: number; filterKey: string; snapshot: string | null; children: ReactNode;
}) {
    const { user, loading } = useAuth();
    const { t } = useLanguage();
    const params = useSearchParams();
    const uid = !loading && user && !user.isAnonymous ? user.uid : null;
    const key = JSON.stringify([uid, query, page, filterKey, snapshot]);
    const [result, setResult] = useState<{ key: string; data: z.infer<typeof memberRanking> } | null>(null);

    const container = useRef<HTMLDivElement>(null);
    const previousPositions = useRef<CardPositions>(new Map());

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
            if (controller.signal.aborted || auth.currentUser?.uid !== uid) return;
            // Measure the standard cards before the ranked ones replace them.
            previousPositions.current = cardPositions(container.current);
            setResult({ key, data });
        };
        load().catch((error: unknown) => {
            if (controller.signal.aborted || auth.currentUser?.uid !== uid) return;
            console.warn("Member ranking unavailable", error instanceof Error ? error.name : "Unknown error");
            setResult({ key, data: { status: snapshot ? "expired" : "standard" } });
        });
        return () => controller.abort();
    }, [key, uid, query, page, filterKey, snapshot]);

    const data = uid && result?.key === key ? result.data : null;
    const applied = data?.status === "applied";
    useLayoutEffect(() => {
        if (!applied) return;
        slideCards(container.current, previousPositions.current);
        previousPositions.current = new Map();
    }, [applied, key]);

    // Later ranked pages must not flash the standard order, which differs from the snapshot.
    if (uid && !data && snapshot) return <VideoGrid isLoading videos={[]} />;
    if (data && data.status !== "applied" && (data.status === "expired" || snapshot)) {
        const firstPage = resetSearchPage(new URLSearchParams(params.toString()));
        return <p role="status" className="text-sm text-muted-foreground">
            {t.search.rankingExpired}{" "}
            <Link href={`/?${firstPage}`} className="underline">{t.search.restartRanking}</Link>
        </p>;
    }
    const pending = Boolean(uid) && !data;
    const status = pending ? t.search.rankingInProgress
        : applied ? t.search.rankingApplied
        : data ? t.search.standardRanking : null;
    // Keep standard results on screen while the first ranked page loads.
    return <div ref={container}>
        {status && <p role="status" className={cn("mb-3 flex items-center gap-2 text-sm",
            pending || applied ? "font-medium text-primary" : "text-muted-foreground")}>
            {(pending || applied) &&
                <Sparkles aria-hidden className={cn("h-4 w-4", pending && "animate-pulse motion-reduce:animate-none")} />}
            {status}
        </p>}
        {data?.status === "applied" ? <>
            {!data.videos.length && filterKey ? <FilteredEmptyState /> :
                <VideoGrid animate={false} videos={data.videos.map(video => ({ ...video, id: video.tweet_id }))} />}
            {(data.has_more || page > 1) &&
                <Pagination currentPage={page} hasMore={data.has_more} rankingSnapshot={data.snapshot} />}
        </> : children}
    </div>;
}
