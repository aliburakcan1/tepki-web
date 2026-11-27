import { Suspense } from "react";
import { Footer } from "@/components/layout/footer";
import { Header } from "@/components/layout/header";
import { LoadingBar } from "@/components/loading-bar";

async function FooterWithCount() {
    const baseUrl = process.env.API_BASE_URL || process.env.NEXT_PUBLIC_API_BASE_URL;
    if (!baseUrl) {
        console.error("Public video count unavailable: API base URL is not configured");
        return <Footer />;
    }

    let videoCount: number | undefined;
    try {
        const response = await fetch(`${baseUrl}/api/stats/public`, {
            next: { revalidate: 900 },
            signal: AbortSignal.timeout(25000),
        });
        if (!response.ok) throw new Error(`Stats request failed: ${response.status}`);
        const data: unknown = await response.json();
        if (!data || typeof data !== 'object' || !('video_count' in data)
            || typeof data.video_count !== 'number' || !Number.isSafeInteger(data.video_count) || data.video_count < 0) {
            throw new Error('Invalid public video count response');
        }
        videoCount = data.video_count;
    } catch (error) {
        console.error("Public video count unavailable", error);
    }
    return <Footer videoCount={videoCount} />;
}

export default function AppLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <div className="flex flex-col min-h-screen">
            <Suspense fallback={null}>
                <LoadingBar />
            </Suspense>
            <Header />
            <main className="flex-1">
                {children}
            </main>
            <Suspense fallback={<Footer />}>
                <FooterWithCount />
            </Suspense>
        </div>
    );
}
