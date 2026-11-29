"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/context/language-provider";
import { renderTweet } from "@/lib/twitter-widgets";

export function AnnotationPreview({ tweetId }: { tweetId: string }) {
  const { t } = useLanguage();
  const a = t.annotation;
  const container = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    const element = container.current;
    if (!element) return;
    const host = document.createElement("div");
    host.className = "w-full";
    element.replaceChildren(host);
    setState("loading");
    renderTweet(tweetId, host, { theme: "dark" }).then(() => {
      if (active) setState("ready");
    }).catch((error: unknown) => {
      host.remove();
      if (active) {
        console.error("Tweet preview failed", error instanceof Error ? error.message : "Unknown error");
        setState("failed");
      }
    });
    return () => {
      active = false;
      host.remove();
    };
  }, [tweetId, attempt]);
  return (
    <aside className="rounded-xl border bg-card p-4 space-y-4 lg:sticky lg:top-24">
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="text-muted-foreground truncate" title={tweetId}>{tweetId}</span>
        <a href={`https://x.com/i/status/${tweetId}`} target="_blank" rel="noopener noreferrer" className="text-primary underline whitespace-nowrap">{a.viewTweet} ↗</a>
      </div>
      {state === "loading" && <p role="status" className="p-8 text-center text-muted-foreground">{a.loading}</p>}
      <div ref={container} className="flex justify-center [&_iframe]:max-w-full" />
      {state === "failed" && (
        <div role="status" className="space-y-3 text-sm">
          <p>{a.previewFailed}</p>
          <Button variant="outline" onClick={() => { setState("loading"); setAttempt(n => n + 1); }}>{a.previewRetry}</Button>
        </div>
      )}
    </aside>
  );
}
