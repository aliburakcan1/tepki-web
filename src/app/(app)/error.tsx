'use client';

import { useLanguage } from "@/context/language-provider";
import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";
import { startTransition } from "react";

export default function AppError({
    reset,
}: {
    error: Error & { digest?: string };
    reset: () => void;
}) {
    const { t } = useLanguage();
    const router = useRouter();

    return (
        <div className="container mx-auto flex flex-col items-center gap-4 px-4 py-16 text-center">
            <p role="alert" className="text-muted-foreground">{t.errors.requestFailed}</p>
            <Button onClick={() => startTransition(() => {
                router.refresh();
                reset();
            })}>{t.errors.retry}</Button>
        </div>
    );
}
