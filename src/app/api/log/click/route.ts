import { NextRequest, NextResponse } from 'next/server';
import { backendHeaders as buildBackendHeaders } from '@/lib/backend-headers';

const API_BASE_URL = process.env.API_BASE_URL || process.env.NEXT_PUBLIC_API_BASE_URL;

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    
    // Validate required fields
    if (!body.event_type || !body.session_id || !body.page) {
      return NextResponse.json(
        { error: 'Missing required fields: event_type, session_id, page' },
        { status: 400 }
      );
    }

    // Forward the request to the backend API
    const backendUrl = `${API_BASE_URL}/log/click`;
    
    const backendHeaders: Record<string, string> = {
      ...buildBackendHeaders(request.headers),
    };
    // Legacy clients (tabs opened before the analytics rollout) send their own id.
    backendHeaders['X-Session-Id'] ??= String(body.session_id).slice(0, 64);
    const clientUserAgent = request.headers.get('user-agent')?.slice(0, 512);
    if (clientUserAgent) {
      backendHeaders['X-Client-User-Agent'] = clientUserAgent;
    }

    const response = await fetch(backendUrl, {
      method: 'POST',
      headers: backendHeaders,
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      // Don't fail the request to the client even if backend logging fails
      return NextResponse.json({ success: false, logged: false }, { status: 200 });
    }

    const data = await response.json();
    return NextResponse.json({ success: true, ...data });
    
  } catch (error) {
    // Don't fail the request to the client even if logging fails
    return NextResponse.json({ success: false, logged: false }, { status: 200 });
  }
}
