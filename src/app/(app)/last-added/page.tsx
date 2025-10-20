import { VideoGrid } from "@/components/video-grid";
import { getLastAddedVideos } from "@/lib/api";
import { Suspense } from "react";

export const revalidate = 300; // Revalidate every 5 minutes

export default async function LastAddedPage() {
    
    return (
        <div className="container max-w-screen-2xl mx-auto px-4 py-8">
            <section className="text-center my-8">
                <h1 className="text-4xl font-headline font-bold">Last Added Videos 🆕</h1>
                <p className="text-muted-foreground mt-2">Check out the latest content.</p>
            </section>
            
            <Suspense fallback={<VideoGrid isLoading={true} videos={[]} />}>
                <Content />
            </Suspense>
        </div>
    );
}

async function Content() {
    const { videos } = await getLastAddedVideos();
    return <VideoGrid videos={videos} />;
}
