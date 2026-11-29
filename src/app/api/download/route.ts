import { NextRequest, NextResponse } from 'next/server';
import { getDownloadLink } from '@/lib/api-server';

// Sanitize filename: remove invalid characters for file systems
function sanitizeFilename(name: string): string {
    // Remove/replace characters that are invalid in filenames across platforms
    return name
        .replace(/[<>:"/\\|?*]/g, '') // Remove invalid Windows filename chars
        .replace(/\s+/g, ' ')          // Normalize whitespace
        .trim()
        .substring(0, 200);            // Limit length to avoid issues
}

export async function GET(request: NextRequest) {
    const { searchParams } = new URL(request.url);
    const tweetId = searchParams.get('id');
    const title = searchParams.get('title');

    if (!tweetId) {
        return NextResponse.json({ error: 'Missing tweet ID' }, { status: 400 });
    }

    try {
        // Get the direct video URL from the backend
        const videoUrl = await getDownloadLink(tweetId);

        if (!videoUrl) {
            return NextResponse.json({ error: 'Could not get download link' }, { status: 404 });
        }

        // Fetch the video from Twitter's CDN without a referrer
        const videoResponse = await fetch(videoUrl, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            },
            signal: request.signal,
        });

        if (!videoResponse.ok) {
            return NextResponse.json(
                { error: `Failed to fetch video: ${videoResponse.statusText}` },
                { status: videoResponse.status }
            );
        }

        if (!videoResponse.body) {
            return NextResponse.json({ error: 'Video response had no body' }, { status: 502 });
        }

        // Create filename from title or fallback to tweet ID
        const baseFilename = title ? sanitizeFilename(title) : `tepki_${tweetId}`;
        const filename = `${baseFilename}.mp4`;

        // For ASCII-only filenames, use simple format
        // For non-ASCII (Turkish, etc.), use RFC 5987 encoding with filename*
        const isAscii = /^[\x00-\x7F]*$/.test(filename);
        const contentDisposition = isAscii
            ? `attachment; filename="${filename}"`
            : `attachment; filename="${encodeURIComponent(filename)}"; filename*=UTF-8''${encodeURIComponent(filename)}`;

        const headers: Record<string, string> = {
            'Content-Type': 'video/mp4',
            'Content-Disposition': contentDisposition,
            'Cache-Control': 'no-cache',
        };
        const length = videoResponse.headers.get('content-length');
        const encoding = videoResponse.headers.get('content-encoding');
        if (length && (!encoding || encoding.toLowerCase() === 'identity')) {
            headers['Content-Length'] = length;
        }

        return new NextResponse(videoResponse.body, {
            status: 200,
            headers,
        });
    } catch (error) {
        console.error('Video download failed', { tweetId, error: error instanceof Error ? error.name : 'unknown' });
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
}
