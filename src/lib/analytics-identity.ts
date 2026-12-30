import { isBotUserAgent } from "./bot-detection";

// First-party analytics identity. Set by src/proxy.ts (server) so ids survive login
// and are not readable by client scripts; see the privacy notice for retention.
export const VISITOR_COOKIE = "tepki_vid";
export const SESSION_COOKIE = "tepki_sid";
export const USER_COOKIE = "tepki_uid";
export const INTERNAL_COOKIE = "tepki_internal";
export const CONSENT_COOKIE = "tepki_consent";
export const LEGACY_USER_COOKIE = "tepki_user_id";

export const VISITOR_MAX_AGE_SECONDS = 365 * 24 * 60 * 60;
export const SESSION_MAX_AGE_SECONDS = 30 * 60;

// Request headers set by the proxy for server components/route handlers. Incoming
// copies are always stripped so clients cannot spoof them.
export const ANALYTICS_HEADERS = {
  visitor: "x-tepki-visitor",
  session: "x-tepki-session",
  user: "x-tepki-user",
  bot: "x-tepki-bot",
  internal: "x-tepki-internal",
  consent: "x-tepki-consent",
} as const;

const ID_RE = /^[A-Za-z0-9_-]{1,128}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function analyticsConsentRequired(): boolean {
  return process.env.NEXT_PUBLIC_ANALYTICS_CONSENT_REQUIRED === "true";
}

export interface IdentityInput {
  cookie: (name: string) => string | undefined;
  userAgent: string | null;
  consentRequired: boolean;
  newId: () => string;
}

export interface CookieWrite {
  name: string;
  value: string;
  maxAge: number;
}

export interface ResolvedIdentity {
  visitorId?: string;
  sessionId?: string;
  uid?: string;
  isBot: boolean;
  isInternal: boolean;
  consentDenied: boolean;
  set: CookieWrite[];
  remove: string[];
}

const validId = (value: string | undefined) => (value && ID_RE.test(value) ? value : undefined);

export function resolveIdentity({ cookie, userAgent, consentRequired, newId }: IdentityInput): ResolvedIdentity {
  const isBot = isBotUserAgent(userAgent);
  const isInternal = cookie(INTERNAL_COOKIE) === "1";
  const uid = validId(cookie(USER_COOKIE));
  const set: CookieWrite[] = [];
  const remove: string[] = [];
  const legacy = cookie(LEGACY_USER_COOKIE);
  if (legacy !== undefined) remove.push(LEGACY_USER_COOKIE);

  if (consentRequired && cookie(CONSENT_COOKIE) !== "granted") {
    for (const name of [VISITOR_COOKIE, SESSION_COOKIE, USER_COOKIE, INTERNAL_COOKIE]) {
      if (cookie(name) !== undefined) remove.push(name);
    }
    return { isBot, isInternal: false, consentDenied: true, set, remove };
  }

  let visitorId = validId(cookie(VISITOR_COOKIE));
  let sessionId = validId(cookie(SESSION_COOKIE));
  // Bots are tagged, never blocked; they just don't get new identifiers.
  if (isBot) return { visitorId, sessionId, uid, isBot, isInternal, consentDenied: false, set, remove };

  if (!visitorId) {
    // Keep continuity with the old anonymous random id (never with a Firebase uid).
    visitorId = legacy && UUID_RE.test(legacy) ? legacy.toLowerCase() : newId();
    set.push({ name: VISITOR_COOKIE, value: visitorId, maxAge: VISITOR_MAX_AGE_SECONDS });
  }
  sessionId ??= newId();
  set.push({ name: SESSION_COOKIE, value: sessionId, maxAge: SESSION_MAX_AGE_SECONDS });
  return { visitorId, sessionId, uid, isBot, isInternal, consentDenied: false, set, remove };
}

// Pseudonymous user id for analytics: HMAC-SHA256(uid) truncated, so raw Firebase
// uids never reach the event store.
export async function hashUserId(uid: string, secret: string | undefined): Promise<string> {
  const encoder = new TextEncoder();
  let digest: ArrayBuffer;
  if (secret) {
    const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    digest = await crypto.subtle.sign("HMAC", key, encoder.encode(uid));
  } else {
    digest = await crypto.subtle.digest("SHA-256", encoder.encode(`tepki-analytics:${uid}`));
  }
  const hex = Array.from(new Uint8Array(digest).slice(0, 12), byte => byte.toString(16).padStart(2, "0")).join("");
  return `u_${hex}`;
}
