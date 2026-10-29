'use client';

import { useLanguage } from "@/context/language-provider";
import { ReactNode } from "react";
import { NavigationProvider } from "@/context/navigation-provider";

export function LastAddedPageContent({ children }: { children: ReactNode }) {
    const { t } = useLanguage();

    return (
        <NavigationProvider>
          <div className="container max-w-screen-2xl mx-auto px-4 py-8">
            <section className="text-center my-8">
                <h1 className="text-4xl font-headline font-bold">{t.lastAdded.title}</h1>
                <p className="text-muted-foreground mt-2">{t.lastAdded.subtitle}</p>
            </section>
            
            {children}
          </div>
        </NavigationProvider>
    );
}
