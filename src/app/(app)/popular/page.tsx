import { getPopularVideos } from "@/lib/api";
import { Suspense } from "react";
import PopularClient from "../_components/popular-client";
import { VideoGrid } from "@/components/video-grid";

export const revalidate = 3600; // Revalidate every hour

export default async function PopularPage() {
    const initialVideos = await getPopularVideos(7, 12);
    
    return (
        <div className="container max-w-screen-2xl mx-auto px-4 py-8">
            <section className="text-center my-8">
                <h1 className="text-4xl font-headline font-bold">Popular Videos 🔥</h1>
                <p className="text-muted-foreground mt-2">Discover what's trending right now.</p>
            </section>
            
            <Suspense fallback={<VideoGrid isLoading={true} videos={[]} />}>
                <PopularClient initialVideos={initialVideos} />
            </Suspense>
        </div>
    );
}
