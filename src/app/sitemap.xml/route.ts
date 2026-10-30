import { fetchSitemapCount, SITEMAP_PAGE_SIZE, SITE_URL, escapeXml } from "@/lib/sitemap-data";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const total = await fetchSitemapCount();
  const pageCount = Math.max(1, Math.ceil(total / SITEMAP_PAGE_SIZE));
  const sitemapUrls = Array.from(
    { length: pageCount },
    (_, id) => new URL(`/sitemaps/${id}`, SITE_URL).toString(),
  );
  const body = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...sitemapUrls.map((url) => `<sitemap><loc>${escapeXml(url)}</loc></sitemap>`),
    "</sitemapindex>",
  ].join("");

  return new Response(body, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
