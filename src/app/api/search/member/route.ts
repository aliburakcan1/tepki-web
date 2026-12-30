import { backendHeaders } from "@/lib/backend-headers";

const responseHeaders = { "Cache-Control": "private, no-store" };

export async function POST(request: Request) {
    if (process.env.MEMBER_SEARCH_RERANK_ENABLED !== "true") {
        return Response.json({ detail: "Not found" }, { status: 404, headers: responseHeaders });
    }
    const authorization = request.headers.get("authorization");
    if (!authorization?.startsWith("Bearer ")) {
        return Response.json({ detail: "Authentication required" }, { status: 401, headers: responseHeaders });
    }
    const base = process.env.API_BASE_URL || process.env.NEXT_PUBLIC_API_BASE_URL;
    if (!base) {
        console.error("Member ranking: API_BASE_URL is not configured");
        return Response.json({ detail: "Search service is not configured" }, { status: 503, headers: responseHeaders });
    }
    try {
        const body = await request.text();
        if (new TextEncoder().encode(body).length > 8_000) {
            return Response.json({ detail: "Request is too large" }, { status: 413, headers: responseHeaders });
        }
        const response = await fetch(`${base.replace(/\/$/, "")}/api/videos/member-ranking`, {
            method: "POST",
            headers: { ...backendHeaders(request.headers), Authorization: authorization },
            cache: "no-store",
            redirect: "error",
            body,
            signal: AbortSignal.timeout(7_000),
        });
        if (!response.ok) {
            console.warn("Member ranking upstream rejected request", { status: response.status });
            return Response.json({ detail: "Member ranking unavailable" }, {
                status: response.status, headers: responseHeaders,
            });
        }
        const data: unknown = await response.json();
        return Response.json(data, { headers: responseHeaders });
    } catch (error) {
        console.error("Member ranking request failed", error instanceof Error ? error.name : "Unknown error");
        return Response.json({ detail: "Member ranking unavailable" }, { status: 502, headers: responseHeaders });
    }
}
