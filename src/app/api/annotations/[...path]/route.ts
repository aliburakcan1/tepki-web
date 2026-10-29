import { NextRequest, NextResponse } from "next/server";

const routes: Record<string, RegExp[]> = {
  GET: [/^me$/, /^editor\/[0-9]{1,20}$/, /^vocabulary$/, /^mine$/, /^review$/, /^catalog$/],
  POST: [/^resolve$/, /^suggestions$/, /^contributions\/[a-zA-Z0-9-]+\/submit$/, /^contributions\/[a-zA-Z0-9-]+\/review$/],
  PUT: [/^drafts\/[0-9]{1,20}$/],
};

async function proxy(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  const target = path.join("/");
  if (!routes[request.method]?.some(pattern => pattern.test(target))) {
    return NextResponse.json({ detail: "Not found." }, { status: 404 });
  }
  const authorization = request.headers.get("authorization");
  if (!authorization?.startsWith("Bearer ")) {
    return NextResponse.json({ detail: "Authentication required." }, { status: 401 });
  }
  const base = process.env.API_BASE_URL || process.env.NEXT_PUBLIC_API_BASE_URL;
  if (!base) {
    console.error("Annotation proxy: API_BASE_URL is not configured");
    return NextResponse.json({ detail: "Annotation service is not configured." }, { status: 503 });
  }
  try {
    const body = request.method === "GET" ? undefined : await request.text();
    if (body && new TextEncoder().encode(body).length > 64_000) {
      return NextResponse.json({ detail: "Request is too large." }, { status: 413 });
    }
    const response = await fetch(`${base.replace(/\/$/, "")}/api/annotations/${target}${request.nextUrl.search}`, {
      method: request.method,
      headers: { Authorization: authorization, "Content-Type": "application/json" },
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(30_000),
    });
    const data: unknown = await response.json();
    if (!response.ok) console.error("Annotation upstream request failed", { target, status: response.status });
    return NextResponse.json(data, { status: response.status, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Annotation proxy request failed", error instanceof Error ? error.message : "Unknown error");
    return NextResponse.json({ detail: "Annotation service could not be reached. Please retry." }, { status: 502 });
  }
}

export { proxy as GET, proxy as POST, proxy as PUT };
