export interface Video {
  id: string; // Keep this for now, it may be the tweetId. The API is not clear on the ID field.
  tweet_id: string;
  title: string;
  url: string;
  tags?: string[];
  views?: number;
  added_at?: string;
  description?: string;
  duration?: string;
  author?: string;
  people?: string[];
  program?: string;
  music?: string[];
  animal?: string[];
  sport?: string[];
  has_more_reacts?: boolean;
  score?: number;
}

export interface User {
  uid: string;
  email: string | null;
  nickname: string | null;
  photoURL?: string | null;
}

export interface Tag {
  name: string;
  count: number;
  category: string;
}

export interface VideoResponse {
  videos: Video[];
  total: number;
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
