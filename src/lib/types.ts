export interface Video {
  id: string; // Keep this for now, it may be the tweetId. The API is not clear on the ID field.
  tweet_id: string;
  title: string;
  url: string;
  tags?: string[];
  views?: number;
  added_at?: string;
  description?: string;
  duration?: number;
  author?: string;
  author_username?: string | null;
  people?: string[];
  program?: string[];
  music?: string[];
  animal?: string[];
  sport?: string[];
  art?: string[];
  has_more_reacts?: boolean;
  score?: number;
}

export interface User {
  uid: string;
  email: string | null;
  nickname: string | null;
  photoURL?: string | null;
  isAnonymous?: boolean;
}

export interface Tag {
  name: string;
  count: number;
  category: string;
}

export interface VideoResponse {
  videos: Video[];
  total: number;
  has_more?: boolean;
  total_is_exact?: boolean;
  search_backend?: 'qdrant' | 'mongodb';
  fallback_used?: boolean;
  candidate_limit?: number | null;
}

export interface LatestVideoResponse {
  videos: Video[];
  has_more: boolean;
}

export interface SimilarVideoResult {
  videos: Video[];
  total: number;
  has_more?: boolean;
  total_is_exact?: boolean;
  search_backend?: 'qdrant' | 'mongodb';
  fallback_used: boolean;
}

export interface SearchVideoResult {
  videos: Video[];
  hasMore: boolean;
  total: number;
  has_more: boolean;
  total_is_exact?: boolean;
  search_backend?: 'qdrant' | 'mongodb';
  fallback_used: boolean;
  candidate_limit?: number | null;
}

export interface SuggestionResponse {
  people: string[];
  tags: string[];
  program: string[];
  music: string[];
  animal: string[];
  sport: string[];
}

export interface VideoDetailResponse extends Video {
  reactions?: Video[];
}

export interface ClickEventMetadata {
  position?: number;
  source?: string;
  [key: string]: any;
}

export interface ClickEventPayload {
  event_type: string;
  tweet_id?: string;
  session_id: string;
  page: string;
  query?: string;
  metadata?: ClickEventMetadata;
  timestamp?: string;
}

export type ClickEventType = 
  | 'video_click' 
  | 'video_card_click'
  | 'favorite_click'
  | 'share_click'
  | 'download_click'
  | 'info_click'
  | 'search_submit'
  | 'tag_click'
  | 'navigation_click'
  | 'page_view';
