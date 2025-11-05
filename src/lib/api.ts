




import { getCookie } from './utils';
import type { Video, Tag, VideoResponse, SuggestionResponse, VideoDetailResponse, ClickEventPayload } from './types';

const USER_ID_COOKIE = 'tepki_user_id';

// Unified API caller with obfuscated actions
async function fetchFromAPI(action: string, data?: any, method: 'GET' | 'POST' = 'POST') {
  const headers = new Headers();
  headers.set('Content-Type', 'application/json');
  const sessionId = getCookie(USER_ID_COOKIE);
  if (sessionId) {
    headers.set('X-Session-Id', sessionId);
  }

  try {
    let url: string;
    const endpoint = '/api/_'; // Single unified endpoint
    
    if (typeof window !== 'undefined') {
      url = `${window.location.origin}${endpoint}`;
    } else {
      const baseUrl = process.env.NEXTAUTH_URL || process.env.VERCEL_URL || 'http://localhost:3000';
      url = `${baseUrl}${endpoint}`;
    }
    
    const options: RequestInit = { headers };
    
    if (method === 'GET') {
      url += `?a=${action}`;
      options.method = 'GET';
    } else {
      options.method = 'POST';
      options.body = JSON.stringify({ a: action, d: data });
    }
    
    const response = await fetch(url, options);

    if (!response.ok) {
      console.error(`API Error: ${response.status} ${response.statusText}`);
      try {
        const errorBody = await response.json();
        console.error('API Error Body:', errorBody);
      } catch (e) {
        // Ignore if body is not json
      }
      return null;
    }
    return await response.json();
  } catch (error) {
    console.error('Network or fetch error:', error);
    return null;
  }
}function transformVideo(apiVideo: any): Video {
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
  const response: VideoResponse | null = await fetchFromAPI('vs', { query, page, limit });
  if (!response) return { videos: [], hasMore: false };

  const videos = response.videos.map(transformVideo);
  const hasMore = (page * limit) < response.total;

  return { videos, hasMore };
};

export const getPopularVideos = async (days: number = 7, limit: number = 12): Promise<Video[]> => {
  const response: { videos: any[] } | null = await fetchFromAPI('pv', { days, limit });
  if (!response || !response.videos) return [];
  return response.videos.map(transformVideo);
};

export const getRandomVideo = async (): Promise<Video | null> => {
  const response = await fetchFromAPI('rv', undefined, 'GET');
  if (!response) return null;
  return transformVideo(response);
};

export const getLastAddedVideos = async (page: number = 1, limit: number = 12): Promise<{ videos: Video[], hasMore: boolean }> => {
    const response: VideoResponse | null = await fetchFromAPI('nv', { page, limit });
    if (!response) return { videos: [], hasMore: false };
    const videos = response.videos.map(transformVideo);
    const hasMore = (page * limit) < response.total;
    return { videos, hasMore };
};

export const getVideoDetails = async (id: string): Promise<Video | undefined> => {
  const response: VideoDetailResponse | null = await fetchFromAPI('vd', { tweet_id: id });
  if (!response) return undefined;
  return transformVideo(response);
};

export const getSimilarVideos = async (id: string, limit: number = 6): Promise<Video[]> => {
    const response: { videos: any[] } | null = await fetchFromAPI('sv', { tweet_id: id, limit });
    if (!response || !response.videos) return [];
    return response.videos.map(transformVideo);
};


export const getTags = async (): Promise<Tag[]> => {
  const response: SuggestionResponse | null = await fetchFromAPI('sg', {});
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
  // This is a mock implementation as there's no public endpoint for this.
  return Promise.resolve({ success: true });
};

export const getDownloadLink = async (tweetId: string): Promise<string | null> => {
  const response = await fetchFromAPI('dl', { tweet_id: tweetId });
  return response?.download_link || null;
}

export const logClick = async (payload: ClickEventPayload): Promise<{ success: boolean }> => {
  try {
    const response = await fetch('/api/log/click', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    
    if (!response.ok) {
      console.error('Failed to log click:', response.status);
      return { success: false };
    }
    
    const data = await response.json();
    return { success: data.success ?? true };
  } catch (error) {
    console.error('Error logging click:', error);
    return { success: false };
  }
}
