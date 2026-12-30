'use client';

import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useLanguage } from '@/context/language-provider';
import { track } from '@/lib/analytics';
import type { Video } from '@/lib/types';
import type { StickerErrorCode, StickerSourceInfo } from '@/lib/sound-sticker';

type Source = { blob: Blob; info: StickerSourceInfo };

function useBlobUrl(blob: Blob | null) {
  const [resource, setResource] = useState<{ blob: Blob; url: string } | null>(null);
  useEffect(() => {
    if (!blob) return;
    let active = true;
    let url = '';
    Promise.resolve().then(() => {
      if (!active) return;
      url = URL.createObjectURL(blob);
      setResource({ blob, url });
    });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [blob]);
  return resource?.blob === blob ? resource.url : '';
}

export default function SoundStickerDialog({ video, onClose }: { video: Video; onClose: () => void }) {
  const { t } = useLanguage();
  const [source, setSource] = useState<Source | null>(null);
  const [result, setResult] = useState<Blob | null>(null);
  const [error, setError] = useState<StickerErrorCode | null>(null);
  const [shareError, setShareError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [position, setPosition] = useState(50);
  const [attempt, setAttempt] = useState(0);
  const operation = useRef<AbortController | null>(null);
  const sourceUrl = useBlobUrl(source?.blob ?? null);
  const resultUrl = useBlobUrl(result);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 60_000);
    async function load() {
      let media: typeof import('@/lib/sound-sticker') | undefined;
      try {
        media = await import('@/lib/sound-sticker');
        const blob = await media.fetchStickerSource(video.tweet_id, controller.signal);
        const info = await media.inspectStickerSource(blob);
        controller.signal.throwIfAborted();
        if (active) setSource({ blob, info });
      } catch (cause) {
        if (active) {
          console.error('Sticker source failed', cause);
          track('sticker_failed', { tweet_id: video.tweet_id, props: { step: 'source', code: media && cause instanceof media.StickerError ? cause.code : 'error' } });
          setError(media && cause instanceof media.StickerError ? cause.code : 'error');
        }
      } finally {
        window.clearTimeout(timeout);
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
      window.clearTimeout(timeout);
      controller.abort();
      operation.current?.abort();
      operation.current = null;
    };
  }, [video.tweet_id, attempt]);

  const create = async () => {
    if (!source || operation.current) return;
    const controller = new AbortController();
    operation.current = controller;
    const timeout = window.setTimeout(() => controller.abort(), 60_000);
    setProcessing(true);
    setError(null);
    setProgress(0);
    let media: typeof import('@/lib/sound-sticker') | undefined;
    try {
      media = await import('@/lib/sound-sticker');
      const output = await media.createSoundSticker(source.blob, source.info, position, controller.signal, value => {
        if (operation.current === controller) setProgress(value);
      });
      if (!controller.signal.aborted) {
        setResult(output);
        track('sticker_created', { tweet_id: video.tweet_id });
      }
    } catch (cause) {
      console.error('Sticker conversion failed', cause);
      track('sticker_failed', { tweet_id: video.tweet_id, props: { step: 'convert', code: media && cause instanceof media.StickerError ? cause.code : 'error' } });
      if (operation.current === controller) {
        setError(media && cause instanceof media.StickerError ? cause.code : 'error');
      }
    } finally {
      window.clearTimeout(timeout);
      if (operation.current === controller) {
        operation.current = null;
        setProcessing(false);
      }
    }
  };

  const retry = () => {
    setError(null);
    if (source) {
      void create();
    } else {
      setLoading(true);
      setAttempt(value => value + 1);
    }
  };

  const share = async () => {
    if (!result) return;
    setShareError(false);
    try {
      await navigator.share({ files: [new File([result], `tepki-${video.tweet_id}.mp4`, { type: 'video/mp4' })] });
      track('sticker_share', { tweet_id: video.tweet_id });
    } catch (cause) {
      if (!(cause instanceof DOMException && cause.name === 'AbortError')) {
        console.error('Sticker sharing failed', cause);
        setShareError(true);
      }
    }
  };

  const shareFile = result ? new File([result], `tepki-${video.tweet_id}.mp4`, { type: 'video/mp4' }) : null;
  const canShare = !!shareFile && typeof navigator !== 'undefined'
    && typeof navigator.share === 'function' && !!navigator.canShare?.({ files: [shareFile] });
  const vertical = source ? source.info.height > source.info.width : false;
  const objectPosition = vertical ? `50% ${position}%` : `${position}% 50%`;

  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t.sticker.make}</DialogTitle>
          <DialogDescription>{t.sticker.description}</DialogDescription>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">{t.sticker.compatibility}</p>
        {loading && <p role="status">{t.sticker.loading}</p>}
        {sourceUrl && !result && (
          <>
            <video
              className="mx-auto aspect-square max-h-64 w-full bg-black object-cover"
              style={{ objectPosition }}
              src={sourceUrl}
              controls
              playsInline
              aria-label={video.title}
              onError={() => setError('unsupported')}
            />
            {source && source.info.width !== source.info.height && (
              <label className="space-y-2 text-sm">
                <span>{t.sticker.position}</span>
                <input
                  type="range" min="0" max="100" value={position}
                  onChange={event => setPosition(Number(event.target.value))}
                  disabled={processing}
                  className="w-full"
                />
              </label>
            )}
          </>
        )}
        {resultUrl && (
          <>
            <video className="mx-auto aspect-square max-h-64 w-full bg-black" src={resultUrl} controls playsInline aria-label={video.title} />
            <p className="text-sm">{t.sticker.instructions}</p>
          </>
        )}
        {processing && (
          <div role="status" className="text-sm">
            {t.sticker.processing} {Math.round(progress * 100)}%
            <progress className="block w-full" max="1" value={progress} aria-label={t.sticker.processing} />
          </div>
        )}
        {error && <p role="alert" className="text-sm text-destructive">{t.sticker[error]}</p>}
        {shareError && <p role="alert" className="text-sm text-destructive">{t.sticker.shareError}</p>}
        <div className="flex flex-wrap gap-2">
          {!result && source && !error && <Button onClick={() => void create()} disabled={processing}>{t.sticker.create}</Button>}
          {error && !processing && <Button onClick={retry}>{t.sticker.retry}</Button>}
          {resultUrl && (
            <Button asChild>
              <a href={resultUrl} download={`tepki-${video.tweet_id}.mp4`}
                onClick={() => track('sticker_download', { tweet_id: video.tweet_id })}>{t.sticker.download}</a>
            </Button>
          )}
          {canShare && <Button variant="outline" onClick={() => void share()}>{t.sticker.share}</Button>}
          <Button variant="outline" onClick={onClose}>{t.sticker.cancel}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
