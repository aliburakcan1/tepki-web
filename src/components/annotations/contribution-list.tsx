"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AnnotationError } from "./annotation-shell";
import { AnnotationPreview } from "./annotation-preview";
import { AnnotationFieldsForm } from "./annotation-fields";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useLanguage } from "@/context/language-provider";
import { useAuth } from "@/context/auth-provider";
import { annotationApi, type AnnotationFields, type Contribution } from "@/lib/annotations";

function ReviewContribution({ item, onReviewed }: { item: Contribution; onReviewed: () => void }) {
  const { t } = useLanguage();
  const a = t.annotation;
  const [fields, setFields] = useState(item.fields);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const labels: Record<keyof AnnotationFields, string> = {
    title: a.heading, content: a.content, people: a.people, tags: a.tags,
    program: a.program, music: a.music, animal: a.animal, sport: a.sport, art: a.art,
  };
  const display = (value: string | string[] | undefined) => Array.isArray(value) ? value.join(", ") : value || "—";

  async function decide(decision: "approve" | "reject") {
    if (decision === "reject" && !reason.trim()) { setError(a.reasonRequired); return; }
    if (decision === "approve" && !fields.title.trim()) { setError(a.required); return; }
    setBusy(true); setError("");
    try {
      await annotationApi.review(item, decision, reason.trim(), decision === "approve" ? fields : undefined);
      onReviewed();
    } catch (err) {
      setError(err instanceof Error ? err.message : a.failed);
    } finally { setBusy(false); }
  }
  return (
    <div className="space-y-6 border-t pt-5">
      <div className="grid gap-6 lg:grid-cols-2 items-start">
        <AnnotationPreview tweetId={item.tweet_id} />
        <div className="space-y-5">
          <p className="text-sm break-all">{a.author}: {item.author_uid}</p>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead><tr className="border-b"><th className="p-2" /><th className="p-2">{a.before}</th><th className="p-2">{a.after}</th></tr></thead>
              <tbody>
                {(Object.keys(labels) as (keyof AnnotationFields)[]).filter(key =>
                  JSON.stringify(item.base_fields?.[key]) !== JSON.stringify(item.fields[key]),
                ).map(key => (
                  <tr key={key} className="border-b align-top">
                    <th scope="row" className="p-2 font-medium">{labels[key]}</th>
                    <td className="p-2 whitespace-pre-wrap break-words max-w-48">{display(item.base_fields?.[key])}</td>
                    <td className="p-2 whitespace-pre-wrap break-words max-w-48">{display(item.fields[key])}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-sm text-muted-foreground">{a.correct}</p>
          <AnnotationFieldsForm fields={fields} onChange={setFields} disabled={busy} />
          <div className="space-y-2">
            <Label htmlFor={`reason-${item.id}`}>{a.reason}</Label>
            <Textarea id={`reason-${item.id}`} value={reason} onChange={e => setReason(e.target.value)} disabled={busy} maxLength={1000} />
          </div>
          {error && <AnnotationError message={error} />}
          <div className="flex flex-wrap gap-3">
            <Button disabled={busy} onClick={() => decide("approve")}>{a.approve}</Button>
            <Button variant="destructive" disabled={busy} onClick={() => decide("reject")}>{a.reject}</Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ContributionList({ review = false }: { review?: boolean }) {
  const { isAdmin } = useAuth();
  const { t, language } = useLanguage();
  const a = t.annotation;
  const [items, setItems] = useState<Contribution[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [page, setPage] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    const operation = review ? annotationApi.reviewQueue : annotationApi.mine;
    operation(page).then(result => {
      if (active) { setItems(result.items); setHasMore(result.has_more); }
    }).catch((err: unknown) => {
      if (active) setError(err instanceof Error ? err.message : a.failed);
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [page, attempt, review, a.failed]);
  function navigate(nextPage: number) {
    setLoading(true); setError(""); setSelected(null); setPage(nextPage);
  }
  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-headline text-3xl font-bold">{review ? a.review : a.mine}</h1>
        <Button variant="outline" disabled={loading} onClick={() => {
          setLoading(true); setError(""); setSelected(null); setAttempt(n => n + 1);
        }}>{a.reload}</Button>
      </div>
      {notice && <p role="status" className="rounded-lg bg-primary/10 p-3">{notice}</p>}
      {error ? <AnnotationError message={error} /> : loading ? <p role="status">{a.loading}</p> : items.length === 0 ? (
        <p className="rounded-lg border p-8 text-center text-muted-foreground">{review ? a.emptyReview : a.emptyMine}</p>
      ) : items.map(item => (
        <article key={item.id} className="rounded-xl border bg-card p-5 space-y-4">
          <div className="flex flex-wrap justify-between items-start gap-4">
            <div className="space-y-2 min-w-0">
              <h2 className="font-semibold break-words">{item.fields.title || item.tweet_id}</h2>
              <p className="text-xs text-muted-foreground">{item.tweet_id} · {new Date(item.updated_at).toLocaleString(language === "tr" ? "tr-TR" : "en-GB")}</p>
              <p className="text-sm">{a.statuses[item.status]}</p>
              {item.reason && <p className="text-sm whitespace-pre-wrap">{item.reason}</p>}
            </div>
            {review ? <Button variant="outline" aria-expanded={selected === item.id} onClick={() => setSelected(selected === item.id ? null : item.id)}>{a.choose}</Button>
              : isAdmin && <Button asChild variant="outline"><Link href={`/annotate/${item.tweet_id}`}>{a.edit}</Link></Button>}
          </div>
          {review && selected === item.id && <ReviewContribution item={item} onReviewed={() => {
            setNotice(a.reviewed);
            setItems(current => current.filter(entry => entry.id !== item.id));
            setSelected(null);
          }} />}
        </article>
      ))}
      <div className="flex justify-center gap-4 items-center">
        <Button variant="outline" disabled={loading || page === 1} onClick={() => navigate(page - 1)}>{a.previous}</Button>
        <span className="text-sm">{a.page} {page}</span>
        <Button variant="outline" disabled={loading || !!error || !hasMore} onClick={() => navigate(page + 1)}>{a.next}</Button>
      </div>
    </section>
  );
}
