'use client';

import { useLanguage } from "@/context/language-provider";
import { Button } from "@/components/ui/button";

export default function AppError({
    reset,
}: {
    error: Error & { digest?: string };
    reset: () => void;
}) {
    const { t } = useLanguage();

    return (
        <div className="container mx-auto flex flex-col items-center gap-4 px-4 py-16 text-center">
            <p className="text-muted-foreground">{t.errors.requestFailed}</p>
            <Button onClick={reset}>{t.errors.retry}</Button>
        </div>
    );
}
