'use client';

import { useLanguage } from "@/context/language-provider";
import Link from "next/link";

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
                <Link href="/privacy" className="text-sm text-foreground underline underline-offset-4 hover:decoration-2">
                    {t.footer.privacy}
                </Link>
            </div>
        </footer>
    )
}
