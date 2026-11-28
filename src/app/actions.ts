'use server';

import { 
  getDownloadLink, 
  getPopularVideos, 
  getVideoDetails,
  getRandomVideo,
  getTags,
  logUserActivity,
  logClick
} from '@/lib/api-server';
import type { ClickEventPayload } from '@/lib/types';

export async function getPopularVideosAction(days: number, limit: number = 12, period?: 'year') {
  return await getPopularVideos(days, limit, period);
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

export async function logUserActivityAction(activity: any) {
  return await logUserActivity(activity);
}

export async function logClickAction(payload: ClickEventPayload) {
  return await logClick(payload);
}

export async function getRandomVideoAction(excludeIds: string[] = []) {
  return await getRandomVideo(excludeIds);
}
