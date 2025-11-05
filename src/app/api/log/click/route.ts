import { NextRequest, NextResponse } from 'next/server';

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
    
    const response = await fetch(backendUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Session-Id': body.session_id,
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      console.error('Backend logging failed:', response.status, response.statusText);
      // Don't fail the request to the client even if backend logging fails
      return NextResponse.json({ success: false, logged: false }, { status: 200 });
    }

    const data = await response.json();
    return NextResponse.json({ success: true, ...data });
    
  } catch (error) {
    console.error('Error logging click event:', error);
    // Don't fail the request to the client even if logging fails
    return NextResponse.json({ success: false, logged: false }, { status: 200 });
  }
}
