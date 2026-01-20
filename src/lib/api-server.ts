// Server-side API client that calls the backend directly
// This is used by Server Actions and Server Components

import { cookies } from 'next/headers';
import type { Video, Tag, VideoResponse, SuggestionResponse, VideoDetailResponse, ClickEventPayload } from './types';

const API_BASE_URL = process.env.API_BASE_URL || process.env.NEXT_PUBLIC_API_BASE_URL;
const USER_ID_COOKIE = 'tepki_user_id';

// Server-side cache: slug -> tweetId mapping
// This avoids expensive searches after the first lookup
const slugToTweetIdCache = new Map<string, string>();

// Cache a slug to tweet ID mapping
export function cacheSlugMapping(slug: string, tweetId: string): void {
  slugToTweetIdCache.set(slug, tweetId);
}

// Get cached tweet ID for a slug
function getCachedTweetId(slug: string): string | undefined {
  return slugToTweetIdCache.get(slug);
}

// Shared HTTP agent for connection reuse
const fetchOptions: RequestInit = {
  keepalive: true,
};

interface BackendFetchOptions extends RequestInit {
  skipSession?: boolean; // Skip cookies for read-only requests to enable caching
}

async function fetchFromBackend(endpoint: string, options: BackendFetchOptions = {}) {
  const { skipSession, ...fetchOpts } = options;

  const headers = new Headers(fetchOpts.headers || {});
  headers.set('Content-Type', 'application/json');

  // Only read cookies if we need session ID (this makes the request dynamic)
  if (!skipSession) {
    const cookieStore = await cookies();
    const sessionId = cookieStore.get(USER_ID_COOKIE)?.value;
    if (sessionId) {
      headers.set('X-Session-Id', sessionId);
    }
  }

  try {
    const url = `${API_BASE_URL}${endpoint}`;
    const startTime = Date.now();

    const response = await fetch(url, {
      ...fetchOptions,
      ...fetchOpts,
      headers,
      // Enable caching for GET requests or when session is skipped
      next: (fetchOpts.method === 'GET' || !fetchOpts.method || skipSession) ? { revalidate: 60 } : undefined,
    });

    const duration = Date.now() - startTime;
    console.log(`[API] ${endpoint} took ${duration}ms`);

    if (!response.ok) {
      console.error(`Backend API Error: ${response.status} ${response.statusText}`);
      try {
        const errorBody = await response.json();
        console.error('Backend API Error Body:', errorBody);
      } catch (e) {
        // Ignore if body is not json
      }
      return null;
    }
    return await response.json();
  } catch (error) {
    console.error('Backend network or fetch error:', error);
    return null;
  }
}

function transformVideo(apiVideo: any): Video {
  return {
    id: apiVideo.tweet_id,
    tweet_id: apiVideo.tweet_id,
    title: apiVideo.title,
    url: apiVideo.url,
    tags: apiVideo.tags || [],
    views: apiVideo.views || 0,
    added_at: apiVideo.added_at,
    description: apiVideo.description || 'No description available.',
    duration: apiVideo.duration || 'N/A',
    author: apiVideo.author || 'Unknown Author',
    people: Array.isArray(apiVideo.people) ? apiVideo.people : [],
    program: apiVideo.program || undefined,
    music: Array.isArray(apiVideo.music) ? apiVideo.music : (typeof apiVideo.music === 'string' && apiVideo.music ? [apiVideo.music] : []),
    animal: Array.isArray(apiVideo.animal) ? apiVideo.animal : [],
    sport: Array.isArray(apiVideo.sport) ? apiVideo.sport : [],
    has_more_reacts: apiVideo.has_more_reacts,
    score: apiVideo.score,
  };
}

export const searchVideos = async (query: string, page: number = 1, limit: number = 12): Promise<{ videos: Video[], hasMore: boolean }> => {
  const response: VideoResponse | null = await fetchFromBackend('/api/videos', {
    method: 'POST',
    body: JSON.stringify({ query, page, limit }),
  });
  if (!response) return { videos: [], hasMore: false };

  const videos = response.videos.map(transformVideo);

  // Pre-cache slug mappings for all videos in the response
  videos.forEach(video => {
    const slug = slugifyForMatch(video.title);
    cacheSlugMapping(slug, video.tweet_id);
  });

  const hasMore = (page * limit) < response.total;

  return { videos, hasMore };
};

export const getPopularVideos = async (days: number = 7, limit: number = 12): Promise<Video[]> => {
  const response: { videos: any[] } | null = await fetchFromBackend('/api/get_popular_videos', {
    method: 'POST',
    body: JSON.stringify({ days, limit })
  });
  if (!response || !response.videos) return [];
  const videos = response.videos.map(transformVideo);

  // Pre-cache slug mappings
  videos.forEach(video => {
    const slug = slugifyForMatch(video.title);
    cacheSlugMapping(slug, video.tweet_id);
  });

  return videos;
};

export const getRandomVideo = async (): Promise<Video | null> => {
  const response = await fetchFromBackend('/api/get_random_reaction', {
    method: 'GET',
    cache: 'no-store' // Always fetch fresh for random
  });
  if (!response) return null;
  return transformVideo(response);
};

export const getLastAddedVideos = async (page: number = 1, limit: number = 12): Promise<{ videos: Video[], hasMore: boolean }> => {
  const response: VideoResponse | null = await fetchFromBackend('/api/new_videos', {
    method: 'POST',
    body: JSON.stringify({ page, limit })
  });
  if (!response) return { videos: [], hasMore: false };
  const videos = response.videos.map(transformVideo);

  // Pre-cache slug mappings
  videos.forEach(video => {
    const slug = slugifyForMatch(video.title);
    cacheSlugMapping(slug, video.tweet_id);
  });

  const hasMore = (page * limit) < response.total;
  return { videos, hasMore };
};

// In-flight request deduplication for video details
const videoDetailsInFlight = new Map<string, Promise<Video | undefined>>();

export const getVideoDetails = async (id: string): Promise<Video | undefined> => {
  // Check if there's already an in-flight request for this ID
  const existingRequest = videoDetailsInFlight.get(id);
  if (existingRequest) {
    return existingRequest;
  }

  const request = (async () => {
    const response: VideoDetailResponse | null = await fetchFromBackend('/api/get_video_details', {
      method: 'POST',
      body: JSON.stringify({ tweet_id: id }),
      skipSession: true, // Video details are public, skip cookies for caching
    });
    if (!response) return undefined;
    return transformVideo(response);
  })();

  videoDetailsInFlight.set(id, request);

  try {
    return await request;
  } finally {
    // Clean up after request completes
    videoDetailsInFlight.delete(id);
  }
};

// Slugify function matching the one in utils.ts for server-side use
function slugifyForMatch(text: string): string {
  const turkishCharMap: Record<string, string> = {
    'ç': 'c', 'Ç': 'C',
    'ğ': 'g', 'Ğ': 'G',
    'ı': 'i', 'İ': 'I',
    'ö': 'o', 'Ö': 'O',
    'ş': 's', 'Ş': 'S',
    'ü': 'u', 'Ü': 'U',
  };

  return text
    .split('')
    .map(char => turkishCharMap[char] || char)
    .join('')
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// Get video by slug - searches for a video whose title matches the slug
export const getVideoBySlug = async (slug: string): Promise<Video | undefined> => {
  // Check cache first - if we've looked up this slug before, we know the tweet ID
  const cachedTweetId = getCachedTweetId(slug);
  if (cachedTweetId) {
    console.log(`[Cache Hit] Slug '${slug}' -> Tweet ID '${cachedTweetId}'`);
    return await getVideoDetails(cachedTweetId);
  }

  // Cache miss - need to search
  console.log(`[Cache Miss] Searching for slug '${slug}'`);

  // Convert slug back to searchable text (replace hyphens with spaces)
  const searchQuery = slug.replace(/-/g, ' ');

  // Search for videos matching this query
  const response = await searchVideos(searchQuery, 1, 20);

  if (!response.videos || response.videos.length === 0) {
    return undefined;
  }

  // Find the video whose slugified title matches the input slug
  const matchingVideo = response.videos.find(video => {
    const videoSlug = slugifyForMatch(video.title);
    return videoSlug === slug;
  });

  if (matchingVideo) {
    // Cache the mapping for future requests
    cacheSlugMapping(slug, matchingVideo.tweet_id);
    // Get full details for this video
    return await getVideoDetails(matchingVideo.tweet_id);
  }

  // If no exact match, return the first result and let getVideoDetails fetch full data
  // This provides a fallback for close matches
  // Also cache this mapping
  cacheSlugMapping(slug, response.videos[0].tweet_id);
  return await getVideoDetails(response.videos[0].tweet_id);
};

// In-flight request deduplication for similar videos
const similarVideosInFlight = new Map<string, Promise<Video[]>>();

export const getSimilarVideos = async (id: string, limit: number = 6): Promise<Video[]> => {
  const cacheKey = `${id}-${limit}`;

  // Check if there's already an in-flight request
  const existingRequest = similarVideosInFlight.get(cacheKey);
  if (existingRequest) {
    return existingRequest;
  }

  const request = (async () => {
    const response: { videos: any[] } | null = await fetchFromBackend('/api/similar_videos', {
      method: 'POST',
      body: JSON.stringify({
        tweet_id: id,
        limit: limit
      }),
      skipSession: true, // Similar videos are public, skip cookies for caching
    });
    if (!response || !response.videos) return [];
    const videos = response.videos.map(transformVideo);

    // Pre-cache slug mappings for similar videos
    videos.forEach(video => {
      const slug = slugifyForMatch(video.title);
      cacheSlugMapping(slug, video.tweet_id);
    });

    return videos;
  })();

  similarVideosInFlight.set(cacheKey, request);

  try {
    return await request;
  } finally {
    similarVideosInFlight.delete(cacheKey);
  }
};

export const getTags = async (): Promise<Tag[]> => {
  const response: SuggestionResponse | null = await fetchFromBackend('/api/suggestions', {
    method: 'POST',
    body: JSON.stringify({})
  });
  if (!response) return [];

  const categorizedTags: { name: string, category: string }[] = [];
  Object.entries(response).forEach(([category, tags]) => {
    if (Array.isArray(tags)) {
      tags.forEach(name => categorizedTags.push({ name, category }));
    }
  });

  const tagCounts = categorizedTags.reduce((acc, { name, category }) => {
    if (!acc[name]) {
      acc[name] = { count: 0, category: category };
    }
    acc[name].count += 1;
    return acc;
  }, {} as Record<string, { count: number, category: string }>);

  return Object.entries(tagCounts).map(([name, { count, category }]) => ({ name, count, category }));
};

export const logUserActivity = async (activity: any) => {
  // Mock implementation
  return Promise.resolve({ success: true });
};

export const getDownloadLink = async (tweetId: string): Promise<string | null> => {
  const response = await fetchFromBackend('/api/get_download_link', {
    method: 'POST',
    body: JSON.stringify({ tweet_id: tweetId })
  });
  return response?.download_link || null;
}

export const logClick = async (payload: ClickEventPayload): Promise<{ success: boolean }> => {
  // Fire and forget - don't await the response to avoid blocking page rendering
  // The fetch will complete in the background
  fetchFromBackend('/log/click', {
    method: 'POST',
    body: JSON.stringify(payload),
  }).catch(error => {
    console.error('Error logging click:', error);
  });

  // Return immediately without waiting
  return { success: true };
}
