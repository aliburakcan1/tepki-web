import { NextResponse, type NextRequest } from "next/server";
import {
  ANALYTICS_HEADERS,
  SESSION_COOKIE,
  VISITOR_COOKIE,
  analyticsConsentRequired,
  hashUserId,
  resolveIdentity,
} from "@/lib/analytics-identity";

let warnedMissingSecret = false;

async function analyticsUserId(uid: string): Promise<string | undefined> {
  const secret = process.env.ANALYTICS_HASH_SECRET;
  if (!secret && process.env.NODE_ENV === "production") {
    if (!warnedMissingSecret) console.warn("ANALYTICS_HASH_SECRET is not set: analytics user ids are omitted");
    warnedMissingSecret = true;
    return undefined;
  }
  return hashUserId(uid, secret);
}

export async function proxy(request: NextRequest) {
  const identity = resolveIdentity({
    cookie: name => request.cookies.get(name)?.value,
    userAgent: request.headers.get("user-agent"),
    consentRequired: analyticsConsentRequired(),
    newId: () => crypto.randomUUID(),
  });

  // Next.js treats a cookie written during a server action as a data change and refetches the
  // current page, which would repeat its search. Page loads and /api/log/event renew cookies.
  const isServerAction = request.headers.has("next-action");
  const usable = (name: string) => !isServerAction || request.cookies.has(name);

  const headers = new Headers(request.headers);
  for (const name of Object.values(ANALYTICS_HEADERS)) headers.delete(name);
  if (identity.visitorId && usable(VISITOR_COOKIE)) headers.set(ANALYTICS_HEADERS.visitor, identity.visitorId);
  if (identity.sessionId && usable(SESSION_COOKIE)) headers.set(ANALYTICS_HEADERS.session, identity.sessionId);
  const userId = identity.uid && await analyticsUserId(identity.uid);
  if (userId) headers.set(ANALYTICS_HEADERS.user, userId);
  if (identity.consentDenied) headers.set(ANALYTICS_HEADERS.consent, "0");
  headers.set(ANALYTICS_HEADERS.bot, identity.isBot ? "1" : "0");
  headers.set(ANALYTICS_HEADERS.internal, identity.isInternal ? "1" : "0");

  const response = NextResponse.next({ request: { headers } });
  if (isServerAction) return response;
  const secure = request.nextUrl.protocol === "https:"
    || request.headers.get("x-forwarded-proto")?.split(",")[0].trim() === "https";
  for (const { name, value, maxAge } of identity.set) {
    response.cookies.set({ name, value, maxAge, path: "/", httpOnly: true, sameSite: "lax", secure });
  }
  for (const name of identity.remove) response.cookies.delete(name);
  // Static pages are otherwise sent with s-maxage; a shared cache must never store one visitor's ids.
  // API routes set their own, possibly stricter, policy.
  if ((identity.set.length || identity.remove.length) && !request.nextUrl.pathname.startsWith("/api/")) {
    response.headers.set("Cache-Control", "private, no-cache");
  }
  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon\\.ico|.*\\.(?:png|jpe?g|gif|svg|webp|avif|ico|txt|xml|webmanifest|js|css|map|woff2?|mp4)$).*)",
  ],
};
