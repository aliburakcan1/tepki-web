"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnnotationFieldsForm } from "./annotation-fields";
import { AnnotationPreview } from "./annotation-preview";
import { AnnotationError } from "./annotation-shell";
import { AnnotationSuggestions } from "./annotation-suggestions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { useLanguage } from "@/context/language-provider";
import { track } from "@/lib/analytics";
import {
  annotationApi, AnnotationRequestError, emptyAnnotation,
  type AnnotationEditorData, type AnnotationFields, type Contribution,
} from "@/lib/annotations";

const SHORTCUT_FIELDS = ["title", "content", "tags", "people", "program"];
const TWEET_URL = /^(https?:\/\/)?(www\.|mobile\.)?(x|twitter)\.com\/\S+\/status(es)?\/\d+/i;

export function AnnotationEditor({ tweetId }: { tweetId: string }) {
  const { t } = useLanguage();
  const a = t.annotation;
  const router = useRouter();
  const [data, setData] = useState<AnnotationEditorData | null>(null);
  const [fields, setFields] = useState<AnnotationFields>(emptyAnnotation);
  const [contribution, setContribution] = useState<Contribution | null>(null);
  const fieldsRef = useRef(fields);
  const contributionRef = useRef(contribution);
  const savedRef = useRef("");
  const [savedSnapshot, setSavedSnapshot] = useState("");
  const inflight = useRef<Promise<Contribution> | null>(null);
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [conflict, setConflict] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [newRevision, setNewRevision] = useState(false);
  const [titleError, setTitleError] = useState("");
  const [notice, setNotice] = useState("");
  const [nextValue, setNextValue] = useState("");
  const [nextBusy, setNextBusy] = useState(false);
  const [nextError, setNextError] = useState("");
  const [trendingBusy, setTrendingBusy] = useState(false);
  const [trendingError, setTrendingError] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const nextInput = useRef<HTMLInputElement>(null);
  const autoFocused = useRef(false);
  const actions = useRef({ publish: () => {}, save: () => {}, focusField: (_field: string) => {}, openTweet: (_input: string) => {} });
  const readonly = contribution?.status === "approved" && !newRevision;
  const dirty = JSON.stringify(fields) !== savedSnapshot;

  useEffect(() => {
    let active = true;
    setData(null); setError(""); setTrendingError(""); setConflict(false); setNewRevision(false); setTitleError(""); setNotice("");
    annotationApi.editor(tweetId).then(result => {
      if (!active) return;
      const draft = result.contribution;
      const initial = draft && (draft.status === "draft" || draft.status === "pending")
        ? draft.fields : result.published ?? draft?.fields ?? emptyAnnotation;
      fieldsRef.current = initial;
      contributionRef.current = result.contribution;
      savedRef.current = JSON.stringify(initial);
      setSavedSnapshot(savedRef.current);
      setFields(initial);
      setContribution(result.contribution);
      setData(result);
    }).catch((err: unknown) => {
      if (active) setError(err instanceof Error ? err.message : "Annotation request failed.");
    });
    return () => { active = false; };
  }, [tweetId, attempt]);

  const save = useCallback(async () => {
    while (inflight.current) await inflight.current;
    const snapshot = JSON.stringify(fieldsRef.current);
    const current = contributionRef.current;
    if (snapshot === savedRef.current && current && current.status !== "approved") return current;
    const pending = annotationApi.save(tweetId, fieldsRef.current, current?.revision ?? null);
    inflight.current = pending;
    setSaving(true);
    try {
      const result = await pending;
      contributionRef.current = result;
      savedRef.current = snapshot;
      setSavedSnapshot(snapshot);
      setContribution(result);
      setError("");
      return result;
    } catch (err) {
      if (err instanceof AnnotationRequestError && err.status === 409) setConflict(true);
      throw err;
    } finally {
      inflight.current = null;
      setSaving(false);
    }
  }, [tweetId]);

  useEffect(() => {
    if (!data || readonly || busy || conflict || !dirty) return;
    const timer = setTimeout(() => {
      save().catch((err: unknown) => setError(err instanceof Error ? err.message : a.saveFailed));
    }, 1000);
    return () => clearTimeout(timer);
  }, [fields, data, readonly, busy, conflict, dirty, save, a.saveFailed]);

  useEffect(() => {
    const hasChanges = () => data && JSON.stringify(fieldsRef.current) !== savedRef.current;
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (hasChanges()) { event.preventDefault(); event.returnValue = ""; }
    };
    const click = (event: MouseEvent) => {
      if (event.defaultPrevented || !hasChanges() || !(event.target instanceof Element)) return;
      const link = event.target.closest("a");
      if (!link || link.target === "_blank" || link.hasAttribute("download")) return;
      const destination = new URL(link.href, location.href);
      if (destination.href === location.href || destination.hash && destination.pathname === location.pathname) return;
      if (!window.confirm(a.leave)) { event.preventDefault(); event.stopPropagation(); }
    };
    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("click", click, true);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      document.removeEventListener("click", click, true);
    };
  }, [data, a.leave]);

  function change(next: AnnotationFields) {
    fieldsRef.current = next;
    setFields(next);
    if (next.title.trim()) setTitleError("");
  }
  async function changeTrending(trending: boolean) {
    setTrendingBusy(true);
    setTrendingError("");
    try {
      const result = await annotationApi.setTrending(tweetId, trending);
      setData(current => current?.tweet_id === tweetId ? { ...current, is_trending: result.trending } : current);
    } catch (err) {
      setTrendingError(err instanceof Error ? err.message : a.failed);
    } finally {
      setTrendingBusy(false);
    }
  }
  function focusField(name: string) {
    const container = root.current;
    if (!container) return;
    requestAnimationFrame(() => container.querySelector<HTMLElement>(`[data-field="${name}"]`)?.focus());
  }
  async function publish() {
    if (!fieldsRef.current.title.trim()) { setTitleError(a.required); focusField("title"); return; }
    setBusy(true); setError(""); setNotice("");
    try {
      const draft = await save();
      const result = await annotationApi.publish(draft.id, draft.revision);
      contributionRef.current = result;
      setContribution(result);
      setData(current => current ? { ...current, published: result.fields, contribution: result } : current);
      setNewRevision(false);
      setNotice(a.publishedNext);
      nextInput.current?.focus();
      track("contribution_publish", { tweet_id: tweetId, props: { ok: true } });
    } catch (err) {
      track("contribution_publish", { tweet_id: tweetId, props: { ok: false } });
      if (err instanceof AnnotationRequestError && err.status === 409) setConflict(true);
      setError(err instanceof Error ? err.message : a.failed);
    } finally { setBusy(false); }
  }
  async function openTweet(input: string) {
    const value = input.trim();
    if (!value || nextBusy) return;
    setNextBusy(true); setNextError("");
    try {
      const result = await annotationApi.resolve(value);
      if (result.tweet_id === tweetId) { setNextValue(""); return; }
      if (JSON.stringify(fieldsRef.current) !== savedRef.current) {
        const saved = !conflict && await save().then(() => true, () => false);
        if (!saved && !window.confirm(a.leave)) return;
      }
      router.push(`/annotate/${result.tweet_id}`);
    } catch (err) {
      setNextError(err instanceof Error ? err.message : a.failed);
    } finally { setNextBusy(false); }
  }
  actions.current = {
    publish: () => { if (data && !readonly && !busy && !conflict) void publish(); },
    save: () => {
      if (data && !readonly && !busy && !conflict) {
        save().catch((err: unknown) => setError(err instanceof Error ? err.message : a.saveFailed));
      }
    },
    focusField,
    openTweet: value => { setNextValue(value); void openTweet(value); },
  };

  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      const modifier = event.ctrlKey || event.metaKey;
      if (modifier && !event.altKey && event.key === "Enter") {
        event.preventDefault(); actions.current.publish();
      } else if (modifier && !event.altKey && !event.shiftKey && event.key.toLowerCase() === "s") {
        event.preventDefault(); actions.current.save();
      } else if (event.altKey && !modifier && /^Digit[1-5]$/.test(event.code)) {
        event.preventDefault(); actions.current.focusField(SHORTCUT_FIELDS[Number(event.code.slice(5)) - 1]);
      }
    };
    const paste = (event: ClipboardEvent) => {
      if (event.target instanceof Element && event.target.closest("input, textarea, [contenteditable='true']")) return;
      const text = event.clipboardData?.getData("text").trim() ?? "";
      if (!TWEET_URL.test(text)) return;
      event.preventDefault();
      actions.current.openTweet(text);
    };
    window.addEventListener("keydown", keydown);
    document.addEventListener("paste", paste);
    return () => {
      window.removeEventListener("keydown", keydown);
      document.removeEventListener("paste", paste);
    };
  }, []);

  useEffect(() => {
    if (!data || readonly || autoFocused.current) return;
    autoFocused.current = true;
    if (document.activeElement && document.activeElement !== document.body) return;
    const current = fieldsRef.current;
    const empty = !current.title.trim() ? "title" : !current.content.trim() ? "content"
      : !current.tags.length ? "tags" : !current.people.length ? "people" : null;
    if (empty) actions.current.focusField(empty);
  }, [data, readonly]);
  async function reload() {
    if ((dirty || conflict) && !window.confirm(a.leave)) return;
    if (conflict && contributionRef.current) {
      setBusy(true);
      try {
        const latest = await annotationApi.editor(tweetId);
        if (latest.contribution) {
          await annotationApi.save(tweetId, fieldsRef.current, latest.contribution.revision, true);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : a.failed);
        return;
      } finally { setBusy(false); }
    }
    setAttempt(n => n + 1);
  }

  if (!data) return error ? (
    <div className="space-y-3"><AnnotationError message={error} /><Button onClick={reload}>{a.retry}</Button></div>
  ) : <p role="status">{a.loading}</p>;

  const status = contribution?.status;
  const statusText = saving ? a.saving : dirty ? a.unsaved : contribution ? a.saved : a.ready;
  const locked = readonly || busy;
  return (
    <div ref={root} className="space-y-3">
      <div className="sticky top-16 z-20 -mx-1 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border bg-card/95 px-3 py-2 shadow-sm backdrop-blur">
        <Link href="/annotate" className="text-sm text-primary hover:underline" title={a.other}>← {a.back}</Link>
        <h1 className="font-headline text-base font-semibold">{data.published ? a.editTitle : a.title}</h1>
        {(status || data.published) && <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs">{a.statuses[status ?? "approved"]}</span>}
        {!readonly && <span role="status" aria-live="polite" className="text-xs text-muted-foreground">{statusText}</span>}
        <form className="ml-auto flex min-w-[16rem] flex-1 items-center gap-2 sm:max-w-sm" onSubmit={event => {
          event.preventDefault(); void openTweet(nextValue);
        }}>
          <Input ref={nextInput} value={nextValue} onChange={event => { setNextValue(event.target.value); setNextError(""); }}
            aria-label={a.nextTweet} placeholder={a.nextPlaceholder} className="h-8 text-sm" disabled={nextBusy}
            aria-invalid={nextError ? true : undefined} />
          <Button type="submit" size="sm" variant="outline" disabled={nextBusy || !nextValue.trim()}>{a.nextTweet}</Button>
        </form>
        {!readonly && (
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" title="Ctrl+S" disabled={busy || saving || conflict} onClick={() => actions.current.save()}>{a.save}</Button>
            <Button size="sm" title="Ctrl+Enter" disabled={busy || saving || conflict} onClick={publish}>{busy ? a.submitting : a.submit}</Button>
          </div>
        )}
        {nextError && <p role="alert" className="basis-full text-xs text-destructive">{nextError}</p>}
      </div>
      {notice && <p role="status" className="rounded-lg bg-primary/10 px-3 py-2 text-sm">{notice}</p>}
      {data.published && (status === "draft" || status === "pending") && (
        <p role="status" className="text-xs text-primary">{a.draftRestored}</p>
      )}
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(320px,5fr)_minmax(0,7fr)]">
        <div className="min-w-0 space-y-2 lg:sticky lg:top-32 lg:max-h-[calc(100vh-9rem)] lg:overflow-auto">
          <AnnotationPreview tweetId={tweetId} />
          <p className="px-1 text-xs text-muted-foreground">{data.published ? a.editHint : a.newHint}</p>
        </div>
        <div className="min-w-0 space-y-4">
          <section className="rounded-xl border bg-card p-4 md:p-5 space-y-4 shadow-sm" aria-label={a.mainFields}>
            {status === "pending" && <p role="status" className="rounded-lg bg-primary/10 p-3 text-sm">{a.pendingHint}</p>}
            {status === "approved" && !newRevision && (
              <div className="flex flex-wrap items-center gap-3">
                <p role="status" className="text-sm">{a.approvedHint}</p>
                <Button size="sm" variant="outline" onClick={() => {
                  change(data.published ?? contribution!.fields);
                  setNewRevision(true);
                  savedRef.current = "";
                  setSavedSnapshot("");
                  actions.current.focusField("title");
                }}>{a.startRevision}</Button>
              </div>
            )}
            {status === "rejected" && (
              <div className="rounded-lg border p-3 space-y-1 text-sm">
                <p>{a.rejectedHint}</p><p className="whitespace-pre-wrap">{contribution?.reason}</p>
              </div>
            )}
            <AnnotationFieldsForm fields={fields} onChange={change} disabled={locked} titleError={titleError} />
            <div className="space-y-2">
              <label className="flex items-center gap-2 text-sm font-medium">
                <Checkbox checked={data.is_trending} disabled={trendingBusy}
                  onCheckedChange={value => void changeTrending(value === true)} />
                {a.trending}
              </label>
              <p className="text-xs text-muted-foreground">{a.trendingHint}</p>
              {trendingError && <AnnotationError message={trendingError} />}
            </div>
            {error && <AnnotationError message={conflict ? `${a.conflict}\n${error}` : error} />}
            {conflict && <Button variant="outline" disabled={saving || busy} onClick={reload}>{a.reload}</Button>}
          </section>
          <AnnotationSuggestions tweetId={tweetId} fields={fields} onChange={change} disabled={locked} />
          {!readonly && <p className="px-1 text-xs text-muted-foreground">{a.shortcuts}</p>}
        </div>
      </div>
    </div>
  );
}
