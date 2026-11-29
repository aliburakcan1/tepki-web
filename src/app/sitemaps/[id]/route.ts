import { fetchSitemapVideoUrls, SITE_URL, escapeXml } from "@/lib/sitemap-data";

export const dynamic = "force-dynamic";

const publicPages = ["/", "/popular", "/last-added", "/privacy"];

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const { id } = await params;
  const pageId = Number(id);
  if (pageId !== 0) {
    return new Response("Not found", { status: 404 });
  }

  const videoUrls = await fetchSitemapVideoUrls();
  const urls = new Set([
    ...publicPages.map((path) => new URL(path, SITE_URL).toString()),
    ...videoUrls,
  ]);
  const body = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...Array.from(urls, (url) => `<url><loc>${escapeXml(url)}</loc></url>`),
    "</urlset>",
  ].join("");

  return new Response(body, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=3600",
    },
  });
}
