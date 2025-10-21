'use client';

import { useLanguage } from "@/context/language-provider";

export function Footer() {
    const { t } = useLanguage();
    
    return (
        <footer className="w-full mt-auto bg-background/50 border-t">
            <div className="container flex items-center justify-center h-16">
                <p className="text-sm text-muted-foreground">
                    &copy; {new Date().getFullYear()} Tepki. {t.footer.allRightsReserved}
                </p>
            </div>
        </footer>
    )
}
