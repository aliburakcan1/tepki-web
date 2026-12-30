'use client';

import dynamic from 'next/dynamic';
import { useState } from 'react';
import { AudioLines } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useLanguage } from '@/context/language-provider';
import { isStickerDuration } from '@/lib/sticker-duration';
import { track } from '@/lib/analytics';
import type { Video } from '@/lib/types';

const SoundStickerDialog = dynamic(() => import('./sound-sticker-dialog'), { ssr: false });

export function SoundStickerButton({ video }: { video: Video }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);

  if (!isStickerDuration(video.duration)) return null;

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => { track('sticker_open', { tweet_id: video.tweet_id }); setOpen(true); }}>
        <AudioLines aria-hidden="true" />
        {t.sticker.make}
      </Button>
      {open && <SoundStickerDialog video={video} onClose={() => setOpen(false)} />}
    </>
  );
}
