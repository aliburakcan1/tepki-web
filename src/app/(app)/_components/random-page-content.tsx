'use client';

import { useLanguage } from "@/context/language-provider";
import { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";
import { useActivityLogger } from "@/hooks/use-activity-logger";

export function RandomPageContent({ children }: { children: ReactNode }) {
    const { t } = useLanguage();
    const { logClick } = useActivityLogger();
    const router = useRouter();
    
    const handleGetAnotherClick = () => {
        logClick('navigation_click', undefined, {
            action: 'get_another_random',
            source: 'random_page'
        });
        // Force a full refresh to get a new random video
        router.refresh();
    };

    return (
        <div className="container max-w-screen-2xl mx-auto px-4 py-8">
            <section className="text-center my-8">
                <h1 className="text-4xl font-headline font-bold">{t.random.title}</h1>
                <p className="text-muted-foreground mt-2">{t.random.subtitle}</p>
                <Button onClick={handleGetAnotherClick} className="mt-4">
                    {t.random.getAnotherOne}
                </Button>
            </section>
            
            {children}
        </div>
    );
}
