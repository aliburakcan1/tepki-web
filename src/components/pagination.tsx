'use client';

import { usePathname, useSearchParams, useRouter } from "next/navigation";
import { Button } from "./ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useLanguage } from "@/context/language-provider";
import { useActivityLogger } from "@/hooks/use-activity-logger";

export function Pagination({ hasMore, currentPage }: { hasMore: boolean; currentPage: number; }) {
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const { t } = useLanguage();
    const { logClick } = useActivityLogger();

    const handlePageChange = (newPage: number) => {
        logClick('navigation_click', undefined, {
            action: 'pagination',
            from_page: currentPage,
            to_page: newPage,
            direction: newPage > currentPage ? 'next' : 'previous',
            source: 'pagination'
        });
        
        const params = new URLSearchParams(searchParams);
        params.set('page', newPage.toString());
        router.push(`${pathname}?${params.toString()}`);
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
