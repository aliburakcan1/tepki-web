import { NextRequest, NextResponse } from 'next/server';
import { backendHeaders } from '@/lib/backend-headers';

const API_BASE_URL = process.env.API_BASE_URL || process.env.NEXT_PUBLIC_API_BASE_URL;

export async function GET(request: NextRequest) {
  try {
    const response = await fetch(`${API_BASE_URL}/api/get_random_reaction`, {
      method: 'GET',
      headers: backendHeaders(request.headers),
    });

    if (!response.ok) {
      return NextResponse.json(
        { error: `Backend API error: ${response.statusText}` },
        { status: response.status }
      );
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
