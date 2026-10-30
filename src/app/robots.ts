import type { MetadataRoute } from "next";

const siteUrl = new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://tepki.social");

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/admin/", "/favorites", "/contributions", "/annotate", "/login", "/signup"],
    },
    sitemap: new URL("/sitemap.xml", siteUrl).toString(),
  };
}
