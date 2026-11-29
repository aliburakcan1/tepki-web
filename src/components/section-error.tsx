'use client';

import { useLanguage } from '@/context/language-provider';
import { Button } from '@/components/ui/button';

export function SectionError({ message, onRetry }: { message: string; onRetry: () => void }) {
  const { t } = useLanguage();

  return (
    <div role="alert" className="flex flex-col items-center gap-3 py-6 text-center">
      <p className="text-muted-foreground">{message}</p>
      <Button variant="outline" onClick={onRetry}>{t.errors.retry}</Button>
    </div>
  );
}
