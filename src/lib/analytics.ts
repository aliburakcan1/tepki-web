'use client';

import { CONSENT_COOKIE, INTERNAL_COOKIE, USER_COOKIE, analyticsConsentRequired } from './analytics-identity';
import { FILTER_FIELDS } from './search-filters';
import { getCookie } from './utils';

export type AnalyticsPrimitive = string | number | boolean;

export interface TrackFields {
  tweet_id?: string;
  search_id?: string;
  position?: number;
  query?: string;
  source?: string;
  referrer_host?: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  props?: Record<string, unknown>;
}

const ENDPOINT = '/api/log/event';
const MAX_PROPS = 20;

export function pageType(pathname: string, search = ''): string {
  if (pathname === '/') {
    const params = new URLSearchParams(search);
    return ['q', 'query', ...FILTER_FIELDS].some(name => params.get(name)?.trim()) ? 'search' : 'home';
  }
  const segment = pathname.split('/')[1] ?? '';
  return segment.replace(/[^a-z0-9_-]/gi, '').slice(0, 40) || 'other';
}

export function currentQuery(): string | undefined {
  const params = new URLSearchParams(window.location.search);
  const query = (params.get('q') || params.get('query') || '').trim();
  return query ? query.slice(0, 200) : undefined;
}

function cleanProps(props: Record<string, unknown> | undefined): Record<string, AnalyticsPrimitive> | undefined {
  if (!props) return undefined;
  const result: Record<string, AnalyticsPrimitive> = {};
  for (const [rawKey, value] of Object.entries(props)) {
    if (Object.keys(result).length >= MAX_PROPS) break;
    const key = rawKey.replace(/[A-Z]/g, char => `_${char.toLowerCase()}`);
    if (!/^[a-z][a-z0-9_]{0,39}$/.test(key)) continue;
    if (typeof value === 'string') result[key] = value.slice(0, 255);
    else if ((typeof value === 'number' && Number.isFinite(value)) || typeof value === 'boolean') result[key] = value;
  }
  return Object.keys(result).length ? result : undefined;
}

function consentAllows(): boolean {
  return !analyticsConsentRequired() || getCookie(CONSENT_COOKIE) === 'granted';
}

// Fire-and-forget product event. Never throws and never blocks the UI.
export function track(action: string, fields: TrackFields = {}): void {
  if (typeof window === 'undefined' || !consentAllows()) return;
  try {
    const { props, ...rest } = fields;
    const payload = {
      action,
      page: window.location.pathname.slice(0, 512),
      page_type: pageType(window.location.pathname, window.location.search),
      ...rest,
      tweet_id: rest.tweet_id && /^\d{1,20}$/.test(rest.tweet_id) ? rest.tweet_id : undefined,
      search_id: rest.search_id && /^[A-Za-z0-9_-]{1,64}$/.test(rest.search_id) ? rest.search_id : undefined,
      query: rest.query?.slice(0, 200),
      source: rest.source?.slice(0, 64),
      referrer_host: rest.referrer_host?.slice(0, 255),
      utm_source: rest.utm_source?.slice(0, 128),
      utm_medium: rest.utm_medium?.slice(0, 128),
      utm_campaign: rest.utm_campaign?.slice(0, 128),
      position: typeof rest.position === 'number' && rest.position >= 0 ? Math.min(Math.floor(rest.position), 10000) : undefined,
      props: cleanProps({ ...props, ui_language: window.localStorage?.getItem('language') || 'tr' }),
    };
    const body = JSON.stringify(payload);
    if (navigator.sendBeacon?.(ENDPOINT, new Blob([body], { type: 'application/json' }))) return;
    fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true })
      .catch(() => undefined);
  } catch {
    // Analytics must never break the page.
  }
}

// Which videos were actually seen. Batched per list to keep the event volume low; ids are
// comma-joined and chunked because a property value holds at most 255 characters.
const IMPRESSION_CHUNK = 12;
let impressionView = '';
const seen = new Set<string>();
let queued: { tweetId: string; position?: number; searchId?: string }[] = [];
let impressionTimer: ReturnType<typeof setTimeout> | undefined;

function flushImpressions() {
  clearTimeout(impressionTimer);
  impressionTimer = undefined;
  const items = queued;
  queued = [];
  for (const searchId of new Set(items.map(item => item.searchId))) {
    const group = items.filter(item => item.searchId === searchId);
    for (let start = 0; start < group.length; start += IMPRESSION_CHUNK) {
      const chunk = group.slice(start, start + IMPRESSION_CHUNK);
      track('impression', {
        search_id: searchId,
        query: currentQuery(),
        props: {
          tweet_ids: chunk.map(item => item.tweetId).join(','),
          positions: chunk.map(item => item.position ?? -1).join(','),
          count: chunk.length,
        },
      });
    }
  }
}

export function trackImpression(tweetId: string, position?: number, searchId?: string): void {
  const view = window.location.pathname + window.location.search;
  if (view !== impressionView) {
    // Send what the previous view queued before the page fields change further.
    flushImpressions();
    impressionView = view;
    seen.clear();
  }
  if (seen.has(tweetId)) return;
  seen.add(tweetId);
  queued.push({ tweetId, position, searchId });
  impressionTimer ??= setTimeout(flushImpressions, 1000);
}

// Firebase error codes (auth/...) say why sign-in failed without carrying the typed values.
export function authFailure(error: unknown): string {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === 'string' ? code : 'unknown';
}

function writeCookie(name: string, value: string | null, days: number) {
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = value === null
    ? `${name}=; Max-Age=0; path=/; SameSite=Lax${secure}`
    : `${name}=${encodeURIComponent(value)}; Max-Age=${days * 86400}; path=/; SameSite=Lax${secure}`;
}

// Lets the proxy attach a hashed user id and the internal-traffic flag to backend calls.
export function syncAnalyticsIdentity(uid: string | null | undefined, isAdmin: boolean): void {
  if (typeof document === 'undefined') return;
  if (!consentAllows()) {
    for (const name of [USER_COOKIE, INTERNAL_COOKIE]) if (getCookie(name) !== null) writeCookie(name, null, 0);
    return;
  }
  if (uid) {
    if (getCookie(USER_COOKIE) !== uid) writeCookie(USER_COOKIE, uid, 365);
  } else if (getCookie(USER_COOKIE) !== null) {
    writeCookie(USER_COOKIE, null, 0);
  }
  // Admin devices stay marked as internal after logout so their browsing is excluded too.
  if (isAdmin && getCookie(INTERNAL_COOKIE) !== '1') writeCookie(INTERNAL_COOKIE, '1', 365);
}

export function setAnalyticsConsent(granted: boolean): void {
  writeCookie(CONSENT_COOKIE, granted ? 'granted' : 'denied', 180);
}
