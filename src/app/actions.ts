'use server';

import { 
  getDownloadLink, 
  getPopularVideos, 
  getHomeVideos,
  getVideoDetails,
  getRandomVideo,
  getTags,
  getFilterVocabulary,
} from '@/lib/api-server';
import type { FilterField } from '@/lib/search-filters';

export async function getFilterVocabularyAction(field: FilterField, query: string = '') {
  return await getFilterVocabulary(field, query);
}

export async function getPopularVideosAction(days: number, limit: number = 12, period?: 'year') {
  return await getPopularVideos(days, limit, period);
}

export async function getHomeVideosAction(page: number) {
  return await getHomeVideos(page);
}

export async function getVideoDetailsAction(tweetId: string) {
  return await getVideoDetails(tweetId);
}

export async function getDownloadLinkAction(tweetId: string) {
  return await getDownloadLink(tweetId);
}

export async function getTagsAction() {
  return await getTags();
}

export async function getRandomVideoAction(excludeIds: string[] = []) {
  return await getRandomVideo(excludeIds);
}
