'use client';

import { useLanguage } from "@/context/language-provider";
import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";
import { startTransition, useEffect } from "react";
import { track } from "@/lib/analytics";

export default function AppError({
    error,
    reset,
}: {
    error: Error & { digest?: string };
    reset: () => void;
}) {
    const { t } = useLanguage();
    const router = useRouter();

    useEffect(() => { track("error_shown", { source: "page", props: { digest: error.digest ?? "" } }); }, [error]);

    return (
        <div className="container mx-auto flex flex-col items-center gap-4 px-4 py-16 text-center">
            <p role="alert" className="text-muted-foreground">{t.errors.requestFailed}</p>
            <Button onClick={() => {
                track("error_retry", { source: "page" });
                startTransition(() => {
                    router.refresh();
                    reset();
                });
            }}>{t.errors.retry}</Button>
        </div>
    );
}
