"use client";

import { memo, useEffect, useRef, useState } from "react";
import { useLanguage } from "@/context/language-provider";
import { renderVideo } from "@/lib/twitter-widgets";
import { track } from "@/lib/analytics";
import { cn } from "@/lib/utils";
import { Skeleton } from "./ui/skeleton";

interface TwitterVideoEmbedProps {
  tweetId: string;
  title: string;
  source?: string;
  position?: number;
  searchId?: string;
}

function TwitterVideoEmbed({ tweetId, title, source, position, searchId }: TwitterVideoEmbedProps) {
  const { t } = useLanguage();
  const containerRef = useRef<HTMLDivElement>(null);
  const embedRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const shouldLoad = visible || (typeof window !== "undefined" && !("IntersectionObserver" in window));
  const [status, setStatus] = useState<"waiting" | "loading" | "ready" | "failed">("waiting");

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !("IntersectionObserver" in window)) return;

    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setVisible(true);
        observer.disconnect();
      }
    }, { rootMargin: "200px" });
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const container = embedRef.current;
    if (!shouldLoad || !container) return;

    let active = true;
    const host = document.createElement("div");
    container.replaceChildren(host);
    setStatus("loading");
    renderVideo(tweetId, host).then(() => {
      if (active) setStatus("ready");
    }).catch((error: unknown) => {
      host.remove();
      if (active) {
        console.error("[X embed] Failed to render video", error);
        setStatus("failed");
        track("video_embed_failed", { tweet_id: tweetId, source, position, search_id: searchId });
      }
    });

    return () => {
      active = false;
      host.remove();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- analytics context must not reload the embed.
  }, [shouldLoad, tweetId]);

  // The X player is a cross-origin iframe; focus moving into it is the only play signal we get.
  useEffect(() => {
    if (status !== "ready") return;
    const onBlur = () => {
      const active = document.activeElement;
      if (active instanceof HTMLIFrameElement && containerRef.current?.contains(active)) {
        window.removeEventListener("blur", onBlur);
        track("video_play", { tweet_id: tweetId, source, position, search_id: searchId });
      }
    };
    window.addEventListener("blur", onBlur);
    return () => window.removeEventListener("blur", onBlur);
  }, [status, tweetId, source, position, searchId]);

  return (
    <div ref={containerRef} data-x-embed={tweetId} className={status === "ready" ? "relative w-full" : "relative min-h-[320px] w-full"}>
      {status !== "ready" && (
        <div className="flex min-h-[320px] flex-col items-center justify-center gap-3 bg-muted p-6 text-center">
          <p className="font-medium">{title}</p>
          {status === "loading" && <p role="status" className="text-sm text-muted-foreground">{t.videoCard.embedLoading}</p>}
          {status === "failed" && <p role="status" className="text-sm text-muted-foreground">{t.videoCard.embedUnavailable}</p>}
          <a
            href={`https://x.com/i/status/${encodeURIComponent(tweetId)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm font-medium underline underline-offset-4"
          >
            {t.videoCard.openOnX}
          </a>
        </div>
      )}
      <div
        ref={embedRef}
        aria-hidden={status !== "ready"}
        className={cn(
          // X injects inline margins; center the capped embed in the available space.
          "[&_.twitter-tweet]:mx-auto! [&_.twitter-tweet]:my-0!",
          status === "ready" ? "w-full bg-muted" : "pointer-events-none absolute inset-x-0 top-0 opacity-0",
        )}
      />
    </div>
  );
}

export const TwitterVideoEmbedMemo = memo(TwitterVideoEmbed);


export function VideoSkeleton() {
    return (
        <div className="w-full animate-in fade-in duration-500">
            <div className="relative overflow-hidden rounded-lg bg-muted">
                <Skeleton className="w-full aspect-video rounded-lg" />
                <div className="absolute inset-0 -translate-x-full animate-[shimmer_2s_infinite] bg-gradient-to-r from-transparent via-white/10 to-transparent" />
            </div>
            <div className="mt-4 space-y-3">
                <div className="relative overflow-hidden rounded">
                    <Skeleton className="h-5 w-3/4" />
                    <div className="absolute inset-0 -translate-x-full animate-[shimmer_2s_infinite] bg-gradient-to-r from-transparent via-white/10 to-transparent" />
                </div>
                <div className="relative overflow-hidden rounded">
                    <Skeleton className="h-4 w-1/2" />
                    <div className="absolute inset-0 -translate-x-full animate-[shimmer_2s_infinite] bg-gradient-to-r from-transparent via-white/10 to-transparent" />
                </div>
            </div>
        </div>
    )
}
