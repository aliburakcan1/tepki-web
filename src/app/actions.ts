'use server';

import { 
  getDownloadLink, 
  getPopularVideos, 
  getVideoDetails,
  getTags,
  logUserActivity
} from '@/lib/api-server';

export async function getPopularVideosAction(days: number, limit: number = 12) {
  return await getPopularVideos(days, limit);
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
