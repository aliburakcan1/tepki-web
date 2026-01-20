import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
    return (
        <div className="container max-w-screen-2xl mx-auto px-4 py-8 animate-in fade-in duration-200">
            <div className="max-w-4xl mx-auto mb-12">
                {/* Title skeleton - shown first */}
                <Skeleton className="h-8 w-3/4 mb-4" />

                {/* Metadata skeletons */}
                <div className="space-y-2 mb-4">
                    <Skeleton className="h-4 w-1/2" />
                    <Skeleton className="h-4 w-2/3" />
                </div>

                {/* Tags skeleton */}
                <div className="flex flex-wrap gap-2 mb-4">
                    <Skeleton className="h-6 w-20" />
                    <Skeleton className="h-6 w-24" />
                    <Skeleton className="h-6 w-16" />
                    <Skeleton className="h-6 w-28" />
                </div>

                {/* Video player skeleton - loads after title */}
                <Skeleton className="w-full aspect-video rounded-lg" />
            </div>

            {/* Similar videos skeleton */}
            <div className="mt-12">
                <Skeleton className="h-8 w-48 mb-6" />
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                    {[...Array(8)].map((_, i) => (
                        <div key={i} className="space-y-2">
                            <Skeleton className="aspect-video w-full rounded-lg" />
                            <Skeleton className="h-4 w-full" />
                            <Skeleton className="h-4 w-2/3" />
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}
