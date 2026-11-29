import { getPopularVideos } from "@/lib/api-server";
import { PopularPageContent } from "../_components/popular-page-content";
import PopularClient, { type PopularLoadState } from "../_components/popular-client";
import type { Metadata } from "next";

export const revalidate = 3600; // Revalidate every hour

export const metadata: Metadata = {
    title: "Popüler tepki videoları",
    description: "Tepki'de son dönemin popüler ve trend tepki videolarını keşfet.",
    alternates: { canonical: "/popular" },
    openGraph: {
        type: "website",
        title: "Popüler tepki videoları",
        description: "Tepki'de son dönemin popüler ve trend tepki videolarını keşfet.",
    },
    twitter: {
        card: "summary",
        title: "Popüler tepki videoları",
        description: "Tepki'de son dönemin popüler ve trend tepki videolarını keşfet.",
    },
};

export default async function PopularPage() {
    let initialState: PopularLoadState;
    try {
        initialState = { status: 'success', videos: await getPopularVideos(7, 12) };
    } catch {
        initialState = { status: 'error' };
    }
    
    return (
        <PopularPageContent>
            <PopularClient initialState={initialState} />
        </PopularPageContent>
    );
}
