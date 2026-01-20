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
        });

        if (!videoResponse.ok) {
            return NextResponse.json(
                { error: `Failed to fetch video: ${videoResponse.statusText}` },
                { status: videoResponse.status }
            );
        }

        // Get the video data as a stream
        const videoBuffer = await videoResponse.arrayBuffer();

        // Create filename from title or fallback to tweet ID
        const baseFilename = title ? sanitizeFilename(title) : `tepki_${tweetId}`;
        const filename = `${baseFilename}.mp4`;

        // For ASCII-only filenames, use simple format
        // For non-ASCII (Turkish, etc.), use RFC 5987 encoding with filename*
        const isAscii = /^[\x00-\x7F]*$/.test(filename);
        const contentDisposition = isAscii
            ? `attachment; filename="${filename}"`
            : `attachment; filename="${encodeURIComponent(filename)}"; filename*=UTF-8''${encodeURIComponent(filename)}`;

        // Return the video with proper headers for download
        return new NextResponse(videoBuffer, {
            status: 200,
            headers: {
                'Content-Type': 'video/mp4',
                'Content-Disposition': contentDisposition,
                'Content-Length': videoBuffer.byteLength.toString(),
                'Cache-Control': 'no-cache',
            },
        });
    } catch (error) {
        console.error('Download proxy error:', error);
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
}
