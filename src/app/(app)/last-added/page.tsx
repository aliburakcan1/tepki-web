import { VideoGrid } from "@/components/video-grid";
import { getLastAddedVideos } from "@/lib/api-server";
import { Suspense } from "react";
import { LastAddedPageContent } from "../_components/last-added-page-content";

export const revalidate = 300; // Revalidate every 5 minutes

export default async function LastAddedPage() {
    
    return (
        <LastAddedPageContent>
            <Suspense fallback={<VideoGrid isLoading={true} videos={[]} />}>
                <Content />
            </Suspense>
        </LastAddedPageContent>
    );
}

async function Content() {
    const { videos } = await getLastAddedVideos();
    return <VideoGrid videos={videos} />;
}
