'use client';

import { usePathname, useSearchParams, useRouter } from "next/navigation";
import { Button } from "./ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";

export function Pagination({ hasMore, currentPage }: { hasMore: boolean; currentPage: number; }) {
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();

    const handlePageChange = (newPage: number) => {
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
                Previous
            </Button>
            <span className="font-medium">Page {currentPage}</span>
            <Button
                 onClick={() => handlePageChange(currentPage + 1)} 
                 disabled={!hasMore}
                 variant="outline"
            >
                Next
                <ChevronRight className="ml-2 h-4 w-4" />
            </Button>
        </div>
    );
}
