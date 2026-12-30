'use client';

import { usePathname, useSearchParams, useRouter } from "next/navigation";
import { Button } from "./ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useLanguage } from "@/context/language-provider";
import { useActivityLogger } from "@/hooks/use-activity-logger";
import { useNavigation } from "@/context/navigation-provider";

export function Pagination({ hasMore, currentPage, rankingSnapshot }: {
    hasMore: boolean; currentPage: number; rankingSnapshot?: string;
}) {
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const { t } = useLanguage();
    const { logClick } = useActivityLogger();
    const { startTransition } = useNavigation();

    const handlePageChange = (newPage: number) => {
        // Navigate immediately with transition for loading state
        startTransition(() => {
            const params = new URLSearchParams(searchParams);
            params.set('page', newPage.toString());
            if (rankingSnapshot) params.set('rank', rankingSnapshot);
            else params.delete('rank');
            router.push(`${pathname}?${params.toString()}`);
        });
        
        // Fire and forget - don't block navigation
        logClick('navigation_click', undefined, {
            action: 'pagination',
            from_page: currentPage,
            to_page: newPage,
            direction: newPage > currentPage ? 'next' : 'previous',
            source: 'pagination'
        });
    }

    return (
        <div className="flex justify-center items-center gap-4 mt-8">
            <Button 
                onClick={() => handlePageChange(currentPage - 1)} 
                disabled={currentPage <= 1}
                variant="outline"
            >
                <ChevronLeft className="mr-2 h-4 w-4" />
                {t.pagination.previous}
            </Button>
            <span className="font-medium">{t.pagination.page} {currentPage}</span>
            <Button
                 onClick={() => handlePageChange(currentPage + 1)} 
                 disabled={!hasMore}
                 variant="outline"
            >
                {t.pagination.next}
                <ChevronRight className="ml-2 h-4 w-4" />
            </Button>
        </div>
    );
}
