"use client";

import { useEffect, useState } from "react";
import { AnnotationRequestError, annotationApi, type NoiseTerm } from "@/lib/annotations";
import { useLanguage } from "@/context/language-provider";
import { AnnotationError } from "./annotation-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function NoiseTermsPage() {
  const { t } = useLanguage();
  const a = t.annotation;
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [loaded, setLoaded] = useState<{ key: string; items: NoiseTerm[]; has_more: boolean } | null>(null);
  const [current, setCurrent] = useState<NoiseTerm | null>(null);
  const [phrase, setPhrase] = useState("");
  const [error, setError] = useState("");
  const [failure, setFailure] = useState<{ key: string; message: string } | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const dirty = phrase !== (current?.phrase ?? "");
  const key = JSON.stringify([page, query, attempt]);
  const result = loaded?.key === key ? loaded : null;
  const loadError = failure?.key === key ? failure.message : "";

  useEffect(() => {
    const controller = new AbortController();
    annotationApi.noiseTerms(page, query, controller.signal).then(data => {
      if (!controller.signal.aborted) {
        setLoaded({ key, ...data });
        setFailure(null);
      }
    }).catch((err: unknown) => {
      if (!controller.signal.aborted) setFailure({ key, message: err instanceof Error ? err.message : a.failed });
    });
    return () => controller.abort();
  }, [page, query, key, a.failed]);

  function reset() {
    setCurrent(null); setPhrase(""); setError("");
  }

  async function save() {
    setBusy(true); setError(""); setMessage("");
    try {
      await annotationApi.saveNoiseTerm(phrase.trim(), current);
      reset(); setMessage(a.noiseSaved); setAttempt(value => value + 1);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : a.failed);
      if (err instanceof AnnotationRequestError && err.status === 409) setAttempt(value => value + 1);
    } finally { setBusy(false); }
  }

  async function remove(item: NoiseTerm) {
    if (!window.confirm(a.noiseDeleteConfirm)) return;
    setBusy(true); setError(""); setMessage("");
    try {
      await annotationApi.deleteNoiseTerm(item);
      if (current?.id === item.id) reset();
      setMessage(a.noiseDeleted); setAttempt(value => value + 1);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : a.failed);
      if (err instanceof AnnotationRequestError && err.status === 409) setAttempt(value => value + 1);
    } finally { setBusy(false); }
  }

  return (
    <section className="space-y-6">
      <header className="space-y-2">
        <h1 className="font-headline text-3xl font-bold">{a.noiseTitle}</h1>
        <p className="max-w-3xl text-sm text-muted-foreground">{a.noiseHint}</p>
      </header>
      <form className="rounded-xl border bg-card p-4 space-y-4" onSubmit={event => { event.preventDefault(); void save(); }}>
        <h2 className="font-semibold">{current ? a.aliasEdit : a.noiseNew}</h2>
        <div className="space-y-2">
          <Label htmlFor="noise-phrase">{a.noisePhrase}</Label>
          <Input id="noise-phrase" required maxLength={60} disabled={busy} value={phrase}
            onChange={event => setPhrase(event.target.value)} />
        </div>
        {error && <AnnotationError message={error} />}
        {message && <p role="status">{message}</p>}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={busy}>{busy ? a.saving : a.noiseSave}</Button>
          {current && <Button type="button" variant="outline" disabled={busy} onClick={() => {
            if (!dirty || window.confirm(a.leave)) reset();
          }}>{a.aliasCancel}</Button>}
        </div>
      </form>
      <form className="flex flex-wrap items-end gap-2" onSubmit={event => {
        event.preventDefault(); setQuery(search.trim()); setPage(1);
      }}>
        <div className="flex-1 space-y-2">
          <Label htmlFor="noise-search">{a.noiseSearch}</Label>
          <Input id="noise-search" maxLength={100} value={search} onChange={event => setSearch(event.target.value)} />
        </div>
        <Button type="submit">{a.searchButton}</Button>
      </form>
      {loadError ? <div className="space-y-2"><AnnotationError message={loadError} />
        <Button onClick={() => setAttempt(value => value + 1)}>{a.retry}</Button></div>
        : !result ? <p role="status">{a.loading}</p>
          : <div className="space-y-3">
            {!result.items.length && <p>{a.noiseEmpty}</p>}
            {result.items.map(item => <article key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4">
              <h2 className="font-semibold break-words">{item.phrase}</h2>
              <div className="flex gap-2">
                <Button variant="outline" disabled={busy} onClick={() => {
                  if (dirty && !window.confirm(a.leave)) return;
                  setCurrent(item); setPhrase(item.phrase); setError(""); setMessage("");
                }}>{a.aliasEdit}</Button>
                <Button variant="outline" disabled={busy} onClick={() => void remove(item)}>{a.aliasDelete}</Button>
              </div>
            </article>)}
          </div>}
      <nav className="flex justify-center items-center gap-3" aria-label={a.noiseTitle}>
        <Button variant="outline" disabled={page === 1 || busy || !result} onClick={() => setPage(value => value - 1)}>{a.previous}</Button>
        <span>{a.page} {page}</span>
        <Button variant="outline" disabled={busy || !result?.has_more || page >= 10000} onClick={() => setPage(value => value + 1)}>{a.next}</Button>
      </nav>
    </section>
  );
}
