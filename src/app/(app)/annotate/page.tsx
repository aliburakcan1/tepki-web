"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AnnotationError, AnnotationShell } from "@/components/annotations/annotation-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLanguage } from "@/context/language-provider";
import { annotationApi } from "@/lib/annotations";

function TweetEntry() {
  const { t } = useLanguage();
  const a = t.annotation;
  const router = useRouter();
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <section className="mx-auto max-w-2xl rounded-xl border bg-card p-6 md:p-10 space-y-6">
      <div className="space-y-2">
        <h1 className="text-3xl font-headline font-bold">{a.title}</h1>
        <p className="text-muted-foreground">{a.subtitle}</p>
      </div>
      <form className="space-y-4" onSubmit={async event => {
        event.preventDefault();
        if (busy) return;
        setBusy(true); setError("");
        try {
          const result = await annotationApi.resolve(input.trim());
          router.push(`/annotate/${result.tweet_id}`);
        } catch (err) {
          setError(err instanceof Error ? err.message : a.failed);
          setBusy(false);
        }
      }}>
        <Label htmlFor="tweet-input">{a.inputLabel}</Label>
        <Input id="tweet-input" value={input} onChange={event => setInput(event.target.value)}
          placeholder={a.inputPlaceholder} required maxLength={500} disabled={busy} autoComplete="off" autoFocus />
        {error && <AnnotationError message={error} />}
        <Button type="submit" className="w-full sm:w-auto" disabled={busy || !input.trim()}>{busy ? a.opening : a.open}</Button>
      </form>
      <p className="text-sm text-muted-foreground">{a.moderationHint}</p>
    </section>
  );
}

export default function AnnotatePage() {
  return <AnnotationShell adminOnly><TweetEntry /></AnnotationShell>;
}
