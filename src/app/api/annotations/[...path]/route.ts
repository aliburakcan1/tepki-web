import { NextRequest, NextResponse } from "next/server";

const routes: Record<string, RegExp[]> = {
  GET: [/^me$/, /^editor\/[0-9]{1,20}$/, /^vocabulary$/, /^mine$/, /^review$/, /^catalog$/, /^aliases$/, /^trending$/],
  POST: [/^resolve$/, /^suggestions$/, /^contributions\/[a-zA-Z0-9-]+\/submit$/, /^contributions\/[a-zA-Z0-9-]+\/review$/, /^aliases$/, /^aliases\/[a-f0-9]{24}\/delete$/, /^trending$/],
  PUT: [/^drafts\/[0-9]{1,20}$/, /^aliases\/[a-f0-9]{24}$/, /^trending\/[0-9]{1,20}$/],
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
  const schemaVersion = request.headers.get("X-Annotation-Schema-Version");
  if (target !== "me" && schemaVersion !== "2") {
    return NextResponse.json({
      detail: "The annotation editor has been updated. Refresh the page before editing or publishing.",
    }, { status: 409 });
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
    const headers = {
      Authorization: authorization, "Content-Type": "application/json", "X-Annotation-Schema-Version": "2",
    };
    if (request.method !== "GET") {
      const capability = await fetch(`${base.replace(/\/$/, "")}/api/annotations/me`, {
        headers, cache: "no-store", signal: AbortSignal.timeout(30_000),
      });
      const capabilityData: unknown = await capability.json();
      if (!capability.ok) {
        console.error("Annotation schema check failed", { status: capability.status });
        return NextResponse.json(capabilityData, { status: capability.status });
      }
      if (!capabilityData || typeof capabilityData !== "object"
        || !("schema_version" in capabilityData) || capabilityData.schema_version !== 2) {
        console.error("Annotation backend does not support schema version 2");
        return NextResponse.json({
          detail: "The annotation service is being updated. Please retry after the update is complete.",
        }, { status: 409 });
      }
    }
    const response = await fetch(`${base.replace(/\/$/, "")}/api/annotations/${target}${request.nextUrl.search}`, {
      method: request.method,
      headers,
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
