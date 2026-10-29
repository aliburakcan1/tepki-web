"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/context/language-provider";

interface TweetWidgets {
  createTweet: (id: string, element: HTMLElement, options: { theme: string; dnt: boolean }) => Promise<HTMLElement | undefined>;
}

function widgets(): TweetWidgets | undefined {
  const twitter = (window as Window & { twttr?: { widgets?: TweetWidgets } }).twttr;
  return twitter?.widgets;
}

export function AnnotationPreview({ tweetId }: { tweetId: string }) {
  const { t } = useLanguage();
  const a = t.annotation;
  const container = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    let requested = false;
    const element = container.current;
    if (!element) return;
    element.replaceChildren();
    const timeout = window.setTimeout(() => {
      if (active) setState("failed");
    }, 15_000);
    const interval = window.setInterval(() => {
      const api = widgets();
      if (!api || requested) return;
      requested = true;
      window.clearInterval(interval);
      api.createTweet(tweetId, element, { theme: "dark", dnt: true }).then(tweet => {
        if (active) { window.clearTimeout(timeout); setState(tweet ? "ready" : "failed"); }
      }).catch((error: unknown) => {
        console.error("Tweet preview failed", error instanceof Error ? error.message : "Unknown error");
        if (active) { window.clearTimeout(timeout); setState("failed"); }
      });
    }, 200);
    return () => {
      active = false;
      window.clearInterval(interval);
      window.clearTimeout(timeout);
    };
  }, [tweetId, attempt]);
  return (
    <aside className="rounded-xl border bg-card p-4 space-y-4 lg:sticky lg:top-24">
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="text-muted-foreground truncate" title={tweetId}>{tweetId}</span>
        <a href={`https://x.com/i/status/${tweetId}`} target="_blank" rel="noopener noreferrer" className="text-primary underline whitespace-nowrap">{a.viewTweet} ↗</a>
      </div>
      {state === "loading" && <p role="status" className="p-8 text-center text-muted-foreground">{a.loading}</p>}
      <div ref={container} className="flex justify-center [&>iframe]:max-w-full" />
      {state === "failed" && (
        <div role="status" className="space-y-3 text-sm">
          <p>{a.previewFailed}</p>
          <Button variant="outline" onClick={() => { setState("loading"); setAttempt(n => n + 1); }}>{a.previewRetry}</Button>
        </div>
      )}
    </aside>
  );
}
