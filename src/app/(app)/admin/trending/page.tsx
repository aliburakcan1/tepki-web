"use client";

import { useEffect, useState } from "react";
import { AnnotationShell, AnnotationError } from "@/components/annotations/annotation-shell";
import { Button } from "@/components/ui/button";
import { annotationApi, type TrendingList } from "@/lib/annotations";
import { useLanguage } from "@/context/language-provider";

function localDateTime(date: Date) {
    const offset = date.getTimezoneOffset() * 60_000;
    return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

export default function TrendingAdminPage() {
    const { t } = useLanguage();
    const [current, setCurrent] = useState<TrendingList | null>(null);
    const [tweetIds, setTweetIds] = useState("");
    const [startsAt, setStartsAt] = useState(() => localDateTime(new Date()));
    const [endsAt, setEndsAt] = useState(() => localDateTime(new Date(Date.now() + 3 * 86400000)));
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [saved, setSaved] = useState("");

    useEffect(() => {
        annotationApi.trending().then(list => {
            setCurrent(list);
            if (list.active) {
                setTweetIds(list.tweet_ids.join("\n"));
                if (list.starts_at) setStartsAt(localDateTime(new Date(list.starts_at)));
                if (list.ends_at) setEndsAt(localDateTime(new Date(list.ends_at)));
            }
        }).catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load trending list."));
    }, []);

    async function publish() {
        setBusy(true);
        setError("");
        setSaved("");
        try {
            const ids = tweetIds.split(/[\s,]+/).map(value => value.trim()).filter(Boolean);
            if (ids.length === 0 || ids.length > 100 || ids.some(id => !/^[0-9]{1,20}$/.test(id))) {
                throw new Error("Enter between 1 and 100 unique numeric tweet IDs.");
            }
            if (new Set(ids).size !== ids.length) throw new Error("Duplicate tweet IDs are not allowed.");
            const result = await annotationApi.publishTrending(
                ids,
                new Date(startsAt).toISOString(),
                new Date(endsAt).toISOString(),
            );
            setCurrent(result);
            setSaved(result.active ? "Trending list published." : "Trending list scheduled.");
        } catch (err) {
            setError(err instanceof Error ? err.message : "Could not publish trending list.");
        } finally {
            setBusy(false);
        }
    }

    return (
        <AnnotationShell adminOnly>
            <div className="space-y-6">
                <div>
                    <h1 className="text-3xl font-headline font-bold">{t.trendingAdminTitle}</h1>
                    <p className="text-muted-foreground mt-2">Publish an ordered home-page list for a 3-day or custom window.</p>
                </div>
                {error && <AnnotationError message={error} />}
                {saved && <p role="status" className="rounded-lg border border-green-500/40 bg-green-500/5 p-3 text-sm">{saved}</p>}
                {current?.active && (
                    <p className="text-sm text-muted-foreground">
                        Active until {new Date(current.ends_at!).toLocaleString()}
                    </p>
                )}
                <label className="block space-y-2">
                    <span className="text-sm font-medium">Tweet IDs, in display order</span>
                    <textarea
                        value={tweetIds}
                        onChange={event => setTweetIds(event.target.value)}
                        rows={8}
                        className="w-full rounded-lg border bg-background p-3 font-mono"
                        placeholder={"123456789\n987654321"}
                    />
                </label>
                <div className="grid gap-4 sm:grid-cols-2">
                    <label className="space-y-2">
                        <span className="block text-sm font-medium">Starts at</span>
                        <input type="datetime-local" value={startsAt} onChange={event => setStartsAt(event.target.value)}
                            className="w-full rounded-lg border bg-background p-2" />
                    </label>
                    <label className="space-y-2">
                        <span className="block text-sm font-medium">Ends at</span>
                        <input type="datetime-local" value={endsAt} onChange={event => setEndsAt(event.target.value)}
                            className="w-full rounded-lg border bg-background p-2" />
                    </label>
                </div>
                <Button onClick={publish} disabled={busy}>
                    {busy ? "Publishing..." : "Publish trending list"}
                </Button>
            </div>
        </AnnotationShell>
    );
}
