import { NextRequest, NextResponse } from 'next/server';

const API_BASE_URL = process.env.API_BASE_URL || process.env.NEXT_PUBLIC_API_BASE_URL;

// Mapping of obfuscated action codes to actual backend endpoints
const ACTION_MAP: Record<string, string> = {
  'vd': '/api/get_video_details',
  'dl': '/api/get_download_link',
  'pv': '/api/get_popular_reactions',
  'rv': '/api/get_random_reaction',
  'nv': '/api/get_new_reactions',
  'sv': '/api/get_similar_reactions',
  'sg': '/api/get_suggestions',
  'vs': '/api/search_reactions',
};

export async function POST(request: NextRequest) {
  try {
    const { a, d } = await request.json(); // a = action, d = data
    
    if (!a || !ACTION_MAP[a]) {
      return NextResponse.json(
        { error: 'Invalid request' },
        { status: 400 }
      );
    }

    const endpoint = ACTION_MAP[a];
    const method = 'POST';

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        'X-Session-Id': request.headers.get('X-Session-Id') || '',
      },
      body: JSON.stringify(d || {}),
    });

    if (!response.ok) {
      return NextResponse.json(
        { error: 'Service error' },
        { status: response.status }
      );
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error('API route error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const a = searchParams.get('a'); // action
    
    if (!a || !ACTION_MAP[a]) {
      return NextResponse.json(
        { error: 'Invalid request' },
        { status: 400 }
      );
    }

    const endpoint = ACTION_MAP[a];

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'X-Session-Id': request.headers.get('X-Session-Id') || '',
      },
    });

    if (!response.ok) {
      return NextResponse.json(
        { error: 'Service error' },
        { status: response.status }
      );
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error('API route error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
