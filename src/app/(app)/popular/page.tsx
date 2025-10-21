import { getPopularVideos } from "@/lib/api-server";
import { Suspense } from "react";
import PopularClient from "../_components/popular-client";
import { VideoGrid } from "@/components/video-grid";
import { PopularPageContent } from "../_components/popular-page-content";

export const revalidate = 3600; // Revalidate every hour

export default async function PopularPage() {
    const initialVideos = await getPopularVideos(7, 12);
    
    return (
        <PopularPageContent>
            <Suspense fallback={<VideoGrid isLoading={true} videos={[]} />}>
                <PopularClient initialVideos={initialVideos} />
            </Suspense>
        </PopularPageContent>
    );
}
