'use client';

import { useRef } from 'react';
import { ToastAction } from '@/components/ui/toast';
import { useLanguage } from '@/context/language-provider';
import { track } from '@/lib/analytics';
import { useActivityLogger } from '@/hooks/use-activity-logger';
import { useToast } from '@/hooks/use-toast';
import type { ClickEventMetadata, Video } from '@/lib/types';
import { createVideoSlug } from '@/lib/utils';

export function useVideoActions(video: Video, metadata: Pick<ClickEventMetadata, 'source' | 'position' | 'search_id'>) {
  const { t } = useLanguage();
  const { toast } = useToast();
  const { logClick } = useActivityLogger();
  const downloading = useRef(false);

  const handleShare = async () => {
    logClick('share_click', video.tweet_id, metadata);
    const url = `${window.location.origin}/video/${createVideoSlug(video.title)}`;
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(url);
      track('share_result', { tweet_id: video.tweet_id, props: { ok: true } });
      toast({ title: t.videoCard.linkCopied, description: t.videoCard.linkCopiedDesc });
    } catch {
      track('share_result', { tweet_id: video.tweet_id, props: { ok: false } });
      toast({
        variant: 'destructive',
        duration: Infinity,
        title: t.videoCard.copyFailed,
        description: (
          <span>
            {t.videoCard.copyManually}
            <span className="block select-all break-all">{url}</span>
          </span>
        ),
      });
    }
  };

  const handleDownload = async () => {
    if (downloading.current) return;
    downloading.current = true;
    logClick('download_click', video.tweet_id, metadata);
    const pending = toast({
      title: t.videoCard.generatingDownload,
      description: t.videoCard.pleaseWait,
      duration: Infinity,
    });

    try {
      const url = `/api/download?id=${encodeURIComponent(video.tweet_id)}&title=${encodeURIComponent(video.title)}`;
      const response = await fetch(url);
      if (!response.ok) throw new Error(`Download returned ${response.status}`);
      const blob = await response.blob();
      if (blob.size === 0) throw new Error('Download was empty');

      const disposition = response.headers.get('content-disposition') || '';
      const encodedName = /filename\*=UTF-8''([^;]+)/i.exec(disposition)?.[1];
      const plainName = /filename="([^"]+)"/i.exec(disposition)?.[1];
      const filename = encodedName ? decodeURIComponent(encodedName) : plainName || `tepki_${video.tweet_id}.mp4`;
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);

      track('download_result', { tweet_id: video.tweet_id, props: { ok: true } });
      pending.dismiss();
      toast({ title: t.videoCard.downloadReady, description: t.videoCard.downloadReadyDesc });
    } catch (error) {
      track('download_result', {
        tweet_id: video.tweet_id,
        props: { ok: false, reason: error instanceof Error ? error.message : 'unknown' },
      });
      pending.dismiss();
      toast({
        variant: 'destructive',
        duration: Infinity,
        title: t.videoCard.downloadFailed,
        description: t.videoCard.downloadFailedDesc,
        action: (
          <ToastAction altText={t.errors.retry} onClick={() => void handleDownload()}>
            {t.errors.retry}
          </ToastAction>
        ),
      });
    } finally {
      downloading.current = false;
    }
  };

  return { handleShare, handleDownload };
}
