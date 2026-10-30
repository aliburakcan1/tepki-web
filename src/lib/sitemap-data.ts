import { createVideoSlug } from "@/lib/utils";

export const SITE_URL = new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://tepki.social");
export const SITEMAP_PAGE_SIZE = 49_997;

function getApiBaseUrl(): string {
  const apiBaseUrl = process.env.API_BASE_URL || process.env.NEXT_PUBLIC_API_BASE_URL;
  if (!apiBaseUrl) {
    throw new Error("API_BASE_URL must be configured to generate the video sitemap");
  }
  return apiBaseUrl.replace(/\/+$/, "");
}

export async function fetchSitemapCount(): Promise<number> {
  const response = await fetch(`${getApiBaseUrl()}/api/sitemap/count`, {
    next: { revalidate: 3600 },
  });
  if (!response.ok) {
    throw new Error(`Video sitemap count request failed with status ${response.status}`);
  }

  const data: unknown = await response.json();
  if (
    typeof data !== "object" ||
    data === null ||
    !("total" in data) ||
    typeof data.total !== "number" ||
    !Number.isSafeInteger(data.total) ||
    data.total < 0
  ) {
    throw new Error("Video sitemap count response is invalid");
  }
  return data.total;
}

export async function fetchSitemapVideoUrls(offset: number): Promise<string[]> {
  if (!Number.isSafeInteger(offset) || offset < 0) {
    throw new Error("Invalid sitemap offset");
  }

  const response = await fetch(
    `${getApiBaseUrl()}/api/sitemap/videos?offset=${offset}&limit=${SITEMAP_PAGE_SIZE}`,
    { next: { revalidate: 3600 } },
  );
  if (!response.ok) {
    throw new Error(`Video sitemap page request failed with status ${response.status}`);
  }

  const data: unknown = await response.json();
  if (
    typeof data !== "object" ||
    data === null ||
    !("videos" in data) ||
    !Array.isArray(data.videos)
  ) {
    throw new Error("Video sitemap page response is invalid");
  }

  const videoUrls = new Set<string>();
  for (const video of data.videos) {
    if (
      typeof video !== "object" ||
      video === null ||
      !("title" in video) ||
      typeof video.title !== "string"
    ) {
      throw new Error("Video sitemap contains an invalid entry");
    }

    const slug = createVideoSlug(video.title);
    if (slug) {
      videoUrls.add(new URL(`/video/${slug}`, SITE_URL).toString());
    }
  }
  return Array.from(videoUrls);
}

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}
