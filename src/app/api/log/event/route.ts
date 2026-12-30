import { NextRequest, NextResponse } from 'next/server';
import { backendHeaders } from '@/lib/backend-headers';
import { ANALYTICS_HEADERS } from '@/lib/analytics-identity';

const API_BASE_URL = process.env.API_BASE_URL || process.env.NEXT_PUBLIC_API_BASE_URL;
const MAX_BODY_BYTES = 4096;

// Always answers 204: analytics must never surface errors to the client.
export async function POST(request: NextRequest) {
  if (request.headers.get(ANALYTICS_HEADERS.consent) === '0') return new NextResponse(null, { status: 204 });
  try {
    const raw = await request.text();
    if (raw.length > MAX_BODY_BYTES) return new NextResponse(null, { status: 204 });
    const body = JSON.parse(raw);
    if (!body || typeof body !== 'object' || typeof body.action !== 'string') {
      return new NextResponse(null, { status: 204 });
    }
    const headers = backendHeaders(request.headers);
    headers['X-Is-Bot'] = request.headers.get(ANALYTICS_HEADERS.bot) ?? '0';
    const userAgent = request.headers.get('user-agent')?.slice(0, 512);
    if (userAgent) headers['X-Client-User-Agent'] = userAgent;
    await fetch(`${API_BASE_URL}/log/event`, {
      method: 'POST',
      headers,
      body: raw,
      signal: AbortSignal.timeout(5_000),
    });
  } catch {
    // Ignore malformed payloads and backend failures.
  }
  return new NextResponse(null, { status: 204 });
}
