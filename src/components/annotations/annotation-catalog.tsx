"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AnnotationError } from "./annotation-shell";
import { AnnotationPreview } from "./annotation-preview";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLanguage } from "@/context/language-provider";
import { annotationApi, type AnnotationCatalog } from "@/lib/annotations";

export function AnnotationCatalogPage() {
  const { t, language } = useLanguage();
  const a = t.annotation;
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const rawPage = Number(params.get("page") ?? 1);
  const page = Number.isInteger(rawPage) && rawPage >= 1 && rawPage <= 10000 ? rawPage : 1;
  const query = (params.get("q") ?? "").trim().slice(0, 200);
  const [input, setInput] = useState(query);
  const [result, setResult] = useState<{ key: string; data: AnnotationCatalog } | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const key = JSON.stringify([page, query]);
  const data = result?.key === key ? result.data : null;

  useEffect(() => { setInput(query); setSelected(null); }, [query, page]);
  useEffect(() => {
    const controller = new AbortController();
    setError("");
    annotationApi.catalog(page, query, controller.signal).then(data => {
      if (!controller.signal.aborted) setResult({ key, data });
    }).catch((err: unknown) => {
      if (!controller.signal.aborted) setError(err instanceof Error ? err.message : a.failed);
    });
    return () => controller.abort();
  }, [page, query, key, attempt, a.failed]);

  function href(nextPage: number, nextQuery = query) {
    const next = new URLSearchParams({ page: String(nextPage) });
    if (nextQuery) next.set("q", nextQuery);
    return `${pathname}?${next}`;
  }
  const stateLabels = { active: a.activeTweet, deleted: a.deletedTweet, missing: a.missingTweet };
  return (
    <section className="space-y-6">
      <header className="space-y-2">
        <h1 className="font-headline text-3xl font-bold">{a.catalog}</h1>
        <p className="max-w-3xl text-sm text-muted-foreground">{a.catalogHint}</p>
      </header>
      <form className="rounded-xl border bg-card p-4 space-y-3" onSubmit={event => {
        event.preventDefault();
        router.push(href(1, input.trim()));
      }}>
        <Label htmlFor="annotation-catalog-search">{a.catalogSearch}</Label>
        <div className="flex flex-wrap gap-2">
          <Input id="annotation-catalog-search" className="min-w-0 flex-1 basis-48" value={input} maxLength={200}
            onChange={event => setInput(event.target.value)} />
          <Button type="submit">{a.searchButton}</Button>
          {query && <Button asChild type="button" variant="outline"><Link href={href(1, "")}>{a.clearSearch}</Link></Button>}
        </div>
      </form>
      {error ? (
        <div className="space-y-3"><AnnotationError message={error} />
          <Button variant="outline" onClick={() => { setResult(null); setAttempt(n => n + 1); }}>{a.retry}</Button>
        </div>
      ) : !data ? <p role="status">{a.loading}</p> : (
        <>
          <div className="flex flex-wrap justify-between gap-3 text-sm text-muted-foreground" role="status">
            <span>{data.total.toLocaleString(language === "tr" ? "tr-TR" : "en-GB")} {a.totalRecords}</span>
            <span>{a.page} {page} / {Math.max(1, data.total_pages)}</span>
          </div>
          <div className={selected ? "grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] items-start" : ""}>
            <div className="space-y-3 min-w-0">
              {data.items.length === 0 ? <div className="rounded-xl border bg-card p-8 text-center space-y-4">
                <p>{page > 1 ? a.outOfRange : a.emptyCatalog}</p>
                {page > 1 && <Button asChild variant="outline"><Link href={href(1)}>{a.firstPage}</Link></Button>}
              </div> : data.items.map(item => (
                <article key={item.id} className="rounded-xl border bg-card p-5 space-y-4 shadow-sm">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <h2 className="font-semibold break-words">{item.fields.title || a.noTitle}</h2>
                      <p className="text-xs font-mono text-muted-foreground break-all">{item.tweet_id}</p>
                    </div>
                    <span className={`rounded-full border px-2 py-1 text-xs ${item.tweet_state === "active" ? "text-muted-foreground" : "text-amber-600 dark:text-amber-400"}`}>
                      {stateLabels[item.tweet_state]}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2 text-xs">
                    {[...item.fields.people, ...item.fields.tags].slice(0, 12).map((label, index) => (
                      <span key={`${index}-${label}`} className="max-w-full break-words rounded-md bg-secondary px-2 py-1">{label}</span>
                    ))}
                  </div>
                  <div className="space-y-1 text-xs text-muted-foreground">
                    {item.inserted_at !== null && <p>{a.added}: {new Date(item.inserted_at * 1000).toLocaleString(language === "tr" ? "tr-TR" : "en-GB")}</p>}
                    {item.updated_at && <p>{a.updated}: {new Date(item.updated_at).toLocaleString(language === "tr" ? "tr-TR" : "en-GB")}</p>}
                    {item.inserted_at === null && !item.updated_at && <p>{a.unknownDate}</p>}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button asChild size="sm"><Link href={`/annotate/${item.tweet_id}`}>{a.editRecord}</Link></Button>
                    <Button size="sm" variant="outline" aria-expanded={selected === item.tweet_id}
                      onClick={() => setSelected(selected === item.tweet_id ? null : item.tweet_id)}>{a.preview}</Button>
                    <Button asChild size="sm" variant="ghost">
                      <a href={`https://x.com/i/status/${item.tweet_id}`} target="_blank" rel="noopener noreferrer">{a.viewTweet} ↗</a>
                    </Button>
                  </div>
                </article>
              ))}
            </div>
            {selected && <div className="min-w-0 space-y-3 lg:sticky lg:top-24">
              <Button variant="outline" size="sm" onClick={() => setSelected(null)}>{a.closePreview}</Button>
              <AnnotationPreview key={selected} tweetId={selected} />
            </div>}
          </div>
          <nav aria-label={a.catalog} className="flex items-center justify-center gap-4">
            {page > 1 ? <Button asChild variant="outline"><Link href={href(page - 1)}>{a.previous}</Link></Button>
              : <Button variant="outline" disabled>{a.previous}</Button>}
            <span className="text-sm">{a.page} {page}</span>
            {data.has_more && page < 10000 ? <Button asChild variant="outline"><Link href={href(page + 1)}>{a.next}</Link></Button>
              : <Button variant="outline" disabled>{a.next}</Button>}
          </nav>
        </>
      )}
    </section>
  );
}
