'use client';

import { useEffect } from 'react';
import { track } from '@/lib/analytics';
import { useLanguage } from '@/context/language-provider';
import { Button } from '@/components/ui/button';

export function SectionError({ message, onRetry }: { message: string; onRetry: () => void }) {
  const { t } = useLanguage();

  useEffect(() => { track('error_shown', { source: 'section', props: { message } }); }, [message]);

  return (
    <div role="alert" className="flex flex-col items-center gap-3 py-6 text-center">
      <p className="text-muted-foreground">{message}</p>
      <Button variant="outline" onClick={() => { track('error_retry', { source: 'section', props: { message } }); onRetry(); }}>{t.errors.retry}</Button>
    </div>
  );
}
