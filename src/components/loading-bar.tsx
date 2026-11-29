'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { Progress } from './ui/progress';
import { useLanguage } from '@/context/language-provider';

export function LoadingBar() {
    const { t } = useLanguage();
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const [isLoading, setIsLoading] = useState(false);
    const [progress, setProgress] = useState(0);
    const frameRef = useRef<number | null>(null);
    const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

    useEffect(() => {
        frameRef.current = requestAnimationFrame(() => {
            setIsLoading(true);
            setProgress(0);

            const timer1 = setTimeout(() => setProgress(30), 100);
            const timer2 = setTimeout(() => setProgress(60), 300);
            const timer3 = setTimeout(() => setProgress(80), 600);
            const timer4 = setTimeout(() => {
                setProgress(100);
                const hideTimer = setTimeout(() => setIsLoading(false), 200);
                timersRef.current.push(hideTimer);
            }, 1000);

            timersRef.current.push(timer1, timer2, timer3, timer4);
        });

        return () => {
            if (frameRef.current !== null) {
                cancelAnimationFrame(frameRef.current);
                frameRef.current = null;
            }
            timersRef.current.forEach(clearTimeout);
            timersRef.current = [];
        };
    }, [pathname, searchParams]);

    if (!isLoading) return null;

    return (
        <div className="fixed top-0 left-0 right-0 z-50">
            <Progress value={progress} aria-label={t.header.loadingPage} className="h-1 rounded-none" />
        </div>
    );
}
