// Server-side API client that calls the backend directly
// This is used by Server Actions and Server Components

import { cache } from 'react';
import { randomUUID } from 'node:crypto';
import { cookies, headers as requestHeaders } from 'next/headers';
import { videoLabels } from './video-labels';
import type { SearchSort } from './search-sort';
import { backendHeaders } from './backend-headers';
import { FILTER_FIELDS, type FilterField, type FilterVocabulary, type SearchFilters } from './search-filters';
import type { Video, Tag, VideoResponse, LatestVideoResponse, SearchVideoResult, SimilarVideoResult, SuggestionResponse, VideoDetailResponse, ClickEventPayload } from './types';

const API_BASE_URL = process.env.API_BASE_URL || process.env.NEXT_PUBLIC_API_BASE_URL;
const USER_ID_COOKIE = 'tepki_user_id';
const SECTION_REQUEST_TIMEOUT_MS = 10_000;

// Shared HTTP agent for connection reuse
const fetchOptions: RequestInit = {
  keepalive: true,
};

interface BackendFetchOptions extends RequestInit {
  skipSession?: boolean; // Skip cookies for read-only requests to enable caching
}

type BackendResult = { ok: true; status: number; data: any } | { ok: false; status: number | null };

async function requestBackend(endpoint: string, options: BackendFetchOptions = {}): Promise<BackendResult> {
  const { skipSession, ...fetchOpts } = options;
  const started = performance.now();
  const correlationId = randomUUID();
  let status: number | null = null;
  const logFailure = (reason: string) => {
    console.error(JSON.stringify({
      event: 'backend_request_failed',
      endpoint: endpoint.split('?')[0],
      status,
      duration_ms: Math.round(performance.now() - started),
      correlation_id: correlationId,
      reason,
    }));
  };

  const headers = new Headers(skipSession ? undefined : backendHeaders(await requestHeaders()));
  new Headers(fetchOpts.headers).forEach((value, key) => headers.set(key, value));
  headers.set('Content-Type', 'application/json');
  const cacheable = fetchOpts.cache !== 'no-store'
    && (fetchOpts.method === 'GET' || !fetchOpts.method || skipSession);
  if (!cacheable) headers.set('X-Correlation-Id', correlationId);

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
    const response = await fetch(url, {
      ...fetchOptions,
      ...fetchOpts,
      headers,
      next: cacheable ? { revalidate: 60 } : undefined,
    });

    status = response.status;
    if (!response.ok) {
      logFailure('http');
      return { ok: false, status: response.status };
    }
    return { ok: true, status: response.status, data: await response.json() };
  } catch (error) {
    logFailure(error instanceof Error ? error.name : 'unknown');
    return { ok: false, status };
  }
}

async function fetchFromBackend(endpoint: string, options: BackendFetchOptions = {}) {
  const result = await requestBackend(endpoint, options);
  return result.ok ? result.data : null;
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
    description: apiVideo.description || undefined,
    duration: typeof apiVideo.duration === 'number' && Number.isFinite(apiVideo.duration) && apiVideo.duration > 0
      ? apiVideo.duration : undefined,
    author: apiVideo.author || undefined,
    author_username: apiVideo.author_username,
    people: Array.isArray(apiVideo.people) ? apiVideo.people : [],
    program: videoLabels(apiVideo.program),
    music: videoLabels(apiVideo.music),
    animal: videoLabels(apiVideo.animal),
    sport: videoLabels(apiVideo.sport),
    art: videoLabels(apiVideo.art),
    has_more_reacts: apiVideo.has_more_reacts,
    score: apiVideo.score,
  };
}

export const searchVideos = async (query: string, page: number = 1, limit: number = 12, sort: SearchSort = 'relevance', filters: SearchFilters = {}): Promise<SearchVideoResult> => {
  const response: VideoResponse | null = await fetchFromBackend('/api/videos', {
    method: 'POST',
    body: JSON.stringify({ query, page, limit, sort, ...(Object.keys(filters).length ? { filters } : {}) }),
  });
  if (!response || !Array.isArray(response.videos) || typeof response.total !== 'number') {
    throw new Error('Video search failed');
  }

  const videos = response.videos.map(transformVideo);
  const hasMore = typeof response.has_more === 'boolean'
    ? response.has_more
    : (page * limit) < response.total;

  return {
    videos,
    hasMore,
    total: response.total,
    has_more: hasMore,
    total_is_exact: response.total_is_exact,
    search_backend: response.search_backend,
    fallback_used: response.fallback_used === true,
    candidate_limit: response.candidate_limit,
  };
};

export const getFilterVocabulary = async (
  field: FilterField, query: string = '', page: number = 1,
): Promise<FilterVocabulary> => {
  if (!FILTER_FIELDS.includes(field) || typeof query !== 'string' || query.length > 100 || !Number.isInteger(page) || page < 1) {
    throw new Error('Invalid filter vocabulary request');
  }
  const params = new URLSearchParams({ field, q: query, page: String(page), limit: '20' });
  const response: unknown = await fetchFromBackend(`/api/filter-vocabulary?${params}`, {
    method: 'GET', cache: 'no-store', signal: AbortSignal.timeout(SECTION_REQUEST_TIMEOUT_MS),
  });
  if (!response || typeof response !== 'object'
    || !('field' in response) || response.field !== field
    || !('total' in response) || typeof response.total !== 'number' || !Number.isInteger(response.total) || response.total < 0
    || !('has_more' in response) || typeof response.has_more !== 'boolean'
    || !('items' in response) || !Array.isArray(response.items)) {
    throw new Error('Filter vocabulary request failed');
  }
  const items: FilterVocabulary['items'] = [];
  for (const value of response.items) {
    const item: unknown = value;
    if (!item || typeof item !== 'object'
      || !('value' in item) || typeof item.value !== 'string' || !item.value.trim() || item.value.length > 100
      || !('count' in item) || typeof item.count !== 'number' || !Number.isInteger(item.count) || item.count < 1) {
      throw new Error('Invalid filter vocabulary response');
    }
    items.push({ value: item.value, count: item.count });
  }
  return { field, items, total: response.total, has_more: response.has_more };
};

export const getPopularVideos = async (days: number = 7, limit: number = 12, period?: 'year'): Promise<Video[]> => {
  const response: { videos: any[] } | null = await fetchFromBackend('/api/get_popular_videos', {
    method: 'POST',
    body: JSON.stringify({ days, limit, period }),
    signal: AbortSignal.timeout(SECTION_REQUEST_TIMEOUT_MS),
  });
  if (!response || !Array.isArray(response.videos)) throw new Error('Popular videos request failed');
  return response.videos.map(transformVideo);
};

export const getTrendingVideos = async (limit: number = 12): Promise<{ videos: Video[]; source: 'curated' | 'popular'; endsAt: string | null }> => {
  const response: { videos: any[]; source: 'curated' | 'popular'; ends_at: string | null } | null =
    await fetchFromBackend(`/api/trending?limit=${limit}`, {
      method: 'GET',
      skipSession: true,
      signal: AbortSignal.timeout(SECTION_REQUEST_TIMEOUT_MS),
    });
  if (!response || !Array.isArray(response.videos)) {
    throw new Error('Trending videos request failed');
  }
  return {
    videos: response.videos.map(transformVideo),
    source: response.source,
    endsAt: response.ends_at,
  };
};

export const getRandomVideo = async (excludeIds: readonly string[] = []): Promise<Video | null> => {
  if (excludeIds.length > 50 || excludeIds.some(id => !/^[0-9]{1,20}$/.test(id))) {
    throw new Error('Invalid random video exclusions');
  }
  const params = new URLSearchParams();
  excludeIds.forEach(id => params.append('exclude_ids', id));
  const endpoint = `/api/get_random_reaction${params.size ? `?${params}` : ''}`;
  const result = await requestBackend(endpoint, {
    method: 'GET',
    cache: 'no-store' // Always fetch fresh for random
  });
  if (!result.ok) {
    if (result.status === 404) return null;
    throw new Error('Random video request failed');
  }
  if (!result.data || typeof result.data.tweet_id !== 'string' || !/^[0-9]{1,20}$/.test(result.data.tweet_id)) {
    throw new Error('Invalid random video response');
  }
  return transformVideo(result.data);
};

export const getLastAddedVideos = async (
  page: number = 1, limit: number = 12, signal: AbortSignal = AbortSignal.timeout(SECTION_REQUEST_TIMEOUT_MS),
): Promise<{ videos: Video[], hasMore: boolean }> => {
  const response: LatestVideoResponse | null = await fetchFromBackend('/api/new_videos', {
    method: 'POST',
    body: JSON.stringify({ page, limit }),
    signal,
  });
  if (!response || !Array.isArray(response.videos) || typeof response.has_more !== 'boolean') {
    throw new Error('Latest videos request failed');
  }
  const videos = response.videos.map(transformVideo);
  return { videos, hasMore: response.has_more };
};

export type HomeVideos = { videos: Video[]; trendingFailed: boolean; latestFailed: boolean };

export const getHomeVideos = async (page: number = 1): Promise<HomeVideos> => {
  const limit = 12;
  const [trending, latest] = await Promise.allSettled([
    getTrendingVideos(limit),
    getLastAddedVideos(page, limit),
  ]);
  const videos: Video[] = [];
  const seen = new Set<string>();
  const addVideos = (items: Video[]) => {
    for (const video of items) {
      if (typeof video.tweet_id !== 'string' || !video.tweet_id.trim()) {
        throw new Error('Invalid home video ID');
      }
      if (!seen.has(video.tweet_id)) {
        seen.add(video.tweet_id);
        videos.push(video);
        if (videos.length === limit) break;
      }
    }
  };

  let trendingFailed = trending.status === 'rejected';
  let latestFailed = false;
  if (trending.status === 'fulfilled') {
    try {
      addVideos(trending.value.videos);
    } catch {
      trendingFailed = true;
    }
  }
  if (videos.length < limit) {
    if (latest.status === 'rejected') {
      latestFailed = true;
    } else {
      try {
        let current = latest.value;
        let currentPage = page;
        const paginationSignal = AbortSignal.timeout(SECTION_REQUEST_TIMEOUT_MS);
        while (videos.length < limit) {
          if (current.videos.length === 0 && current.hasMore) {
            throw new Error('Latest videos returned an empty page with more results');
          }
          addVideos(current.videos);
          if (videos.length === limit || !current.hasMore) break;
          paginationSignal.throwIfAborted();
          current = await getLastAddedVideos(++currentPage, limit, paginationSignal);
        }
      } catch {
        latestFailed = true;
      }
    }
  }
  return { videos, trendingFailed, latestFailed };
};

// In-flight request deduplication for video details
const videoDetailsInFlight = new Map<string, Promise<Video>>();

export const getVideoDetails = async (id: string): Promise<Video> => {
  // Check if there's already an in-flight request for this ID
  const existingRequest = videoDetailsInFlight.get(id);
  if (existingRequest) {
    return existingRequest;
  }

  const request = (async () => {
    const response: VideoDetailResponse | null = await fetchFromBackend('/api/get_video_details', {
      method: 'POST',
      body: JSON.stringify({ tweet_id: id }),
      signal: AbortSignal.timeout(SECTION_REQUEST_TIMEOUT_MS),
    });
    if (!response || typeof response.tweet_id !== 'string' || typeof response.title !== 'string') {
      throw new Error('Video details request failed');
    }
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

// Get video by slug - uses backend O(1) lookup endpoint; cache() dedupes calls within one render.
// Only a backend 404 means "not found"; rate limits, 5xx and network errors throw so the page
// renders an error (HTTP 500) instead of a false 404 that search engines would de-index.
export const getVideoBySlug = cache(async (slug: string): Promise<Video | undefined> => {
  const result = await requestBackend('/api/get_video_by_slug', {
    method: 'POST',
    body: JSON.stringify({ slug }),
  });

  if (!result.ok) {
    if (result.status === 404) {
      return undefined;
    }
    throw new Error(`Video lookup failed (status ${result.status ?? 'network error'})`);
  }

  return transformVideo(result.data);
});

// In-flight request deduplication for similar videos
const similarVideosInFlight = new Map<string, Promise<SimilarVideoResult>>();

export const getSimilarVideos = async (id: string, limit: number = 6): Promise<SimilarVideoResult> => {
  const cacheKey = `${id}-${limit}`;

  // Check if there's already an in-flight request
  const existingRequest = similarVideosInFlight.get(cacheKey);
  if (existingRequest) {
    return existingRequest;
  }

  const request = (async () => {
    const response: { videos: any[]; total: number; has_more?: boolean; total_is_exact?: boolean; search_backend?: 'qdrant' | 'mongodb'; fallback_used?: boolean } | null = await fetchFromBackend('/api/similar_videos', {
      method: 'POST',
      body: JSON.stringify({
        tweet_id: id,
        limit: limit
      }),
    });
    if (!response || !Array.isArray(response.videos)) {
      throw new Error('Similar videos request failed');
    }
    if (typeof response.total !== 'number') {
      throw new Error('Similar videos response is invalid');
    }
    return {
      videos: response.videos.map(transformVideo),
      total: response.total,
      has_more: response.has_more,
      total_is_exact: response.total_is_exact,
      search_backend: response.search_backend,
      fallback_used: response.fallback_used === true,
    };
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
    body: JSON.stringify({}),
    signal: AbortSignal.timeout(SECTION_REQUEST_TIMEOUT_MS),
  });
  if (!response || !(['people', 'tags', 'program', 'music', 'animal', 'sport'] as const).every(
    category => Array.isArray(response[category])
  )) {
    throw new Error('Tags request failed');
  }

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

export const getDownloadLink = async (tweetId: string): Promise<string | null> => {
  const response = await fetchFromBackend('/api/get_download_link', {
    method: 'POST',
    body: JSON.stringify({ tweet_id: tweetId })
  });
  return response?.download_link || null;
}

export const logClick = async (payload: ClickEventPayload): Promise<{ success: boolean }> => {
  const clientUserAgent = (await requestHeaders()).get('user-agent')?.slice(0, 512);
  // Fire and forget - don't await the response to avoid blocking page rendering
  // The fetch will complete in the background
  fetchFromBackend('/log/click', {
    method: 'POST',
    headers: clientUserAgent ? { 'X-Client-User-Agent': clientUserAgent } : undefined,
    body: JSON.stringify(payload),
  }).catch(() => {
    // Silently fail
  });

  // Return immediately without waiting
  return { success: true };
}
