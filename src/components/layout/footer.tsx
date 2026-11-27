'use client';

import { useLanguage } from "@/context/language-provider";

export function Footer({ videoCount }: { videoCount?: number }) {
    const { t, language } = useLanguage();
    
    return (
        <footer className="w-full mt-auto bg-background/50 border-t">
            <div className="container flex min-h-16 flex-wrap items-center justify-center gap-x-3 px-4 py-2">
                <p className="text-sm text-muted-foreground">
                    &copy; {new Date().getFullYear()} Tepki. {t.footer.allRightsReserved}
                </p>
                {videoCount !== undefined && (
                    <p className="text-sm text-muted-foreground">
                        {new Intl.NumberFormat(language === 'tr' ? 'tr-TR' : 'en-US').format(videoCount)} {t.footer.videoCount}
                    </p>
                )}
            </div>
        </footer>
    )
}
