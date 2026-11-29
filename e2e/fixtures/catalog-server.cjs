const http = require("node:http");

const failures = new Map();
const injectableEndpoints = new Set([
  "/api/get_popular_videos", "/api/suggestions", "/api/get_video_details",
]);

const videos = Array.from({ length: 25 }, (_, index) => ({
  tweet_id: (1900000000000000000n + BigInt(25 - index)).toString(),
  title: `Fixture video ${25 - index}`,
  timestamp: index + 1,
  views: (index % 13) * 100,
  url: `https://x.com/i/status/${1900000000000000000n + BigInt(25 - index)}`,
  ...(index === 0 ? { author_username: "fixture_source" } : {}),
  ...(index === 1 ? { author_username: "bad/name", program: ["First show", "Second show"], art: ["Painting", "Theatre"] } : {}),
  ...(index === 2 ? { program: "Legacy show" } : {}),
}));

const randomVideos = [
  ...videos,
  ...Array.from({ length: 35 }, (_, index) => ({
    tweet_id: (1900000000000000100n + BigInt(index)).toString(),
    title: `Random fixture ${index + 1}`,
    url: `https://x.com/i/status/${1900000000000000100n + BigInt(index)}`,
  })),
];

http.createServer(async (request, response) => {
  const url = new URL(request.url, "http://127.0.0.1:8127");
  const send = (status, data) => {
    response.writeHead(status, { "Content-Type": "application/json" });
    response.end(JSON.stringify(data));
  };
  if (request.url === "/health") return send(200, { status: "healthy", fixture: true });
  if (request.method === "POST" && url.pathname === "/__fixture__/fail-next") {
    let body = "";
    for await (const chunk of request) body += chunk;
    let fault;
    try {
      fault = JSON.parse(body);
    } catch {
      return send(400, { detail: "Invalid fixture request JSON" });
    }
    if (typeof fault.session !== "string" || !injectableEndpoints.has(fault.endpoint)
      || (fault.status !== "timeout" && (!Number.isInteger(fault.status) || fault.status < 200 || fault.status > 599))) {
      return send(400, { detail: "Invalid fixture failure" });
    }
    failures.set(`${fault.session}:${fault.endpoint}`, { status: fault.status, body: fault.body });
    return send(200, { status: "configured" });
  }
  const failureKey = `${request.headers["x-session-id"]}:${url.pathname}`;
  const failure = failures.get(failureKey);
  if (failure) {
    failures.delete(failureKey);
    if (failure.status === "timeout") {
      await new Promise(resolve => setTimeout(resolve, 11_000));
      if (!response.destroyed) send(500, { detail: "Delayed fixture response" });
      return;
    }
    return send(failure.status, failure.body ?? { detail: "Controlled fixture failure" });
  }
  if (request.method === "GET" && url.pathname === "/fixture-video.mp4") {
    response.writeHead(200, { "Content-Type": "video/mp4" });
    return response.end("synthetic video data");
  }
  if (request.url === "/api/stats/public") {
    const delay = Number(process.env.E2E_STATS_DELAY_MS || 0);
    if (delay > 0) await new Promise(resolve => setTimeout(resolve, delay));
    return send(200, { video_count: 12345 });
  }
  if (request.url === "/api/suggestions") {
    return send(200, { people: [], tags: ["fixture"], program: [], music: [], animal: [], sport: [] });
  }
  if (request.method === "GET" && url.pathname === "/api/trending") {
    return send(200, { videos: videos.slice(0, 3), source: "curated", ends_at: "2030-12-01T00:00:00Z" });
  }
  if (request.url === "/log/click") return send(200, { status: "logged" });
  if (request.method === "GET" && url.pathname === "/api/sitemap/videos") {
    return send(200, { videos: videos.slice(0, 1000) });
  }
  if (request.method === "GET" && url.pathname === "/api/get_random_reaction") {
    const excluded = url.searchParams.getAll("exclude_ids");
    const video = randomVideos.find(item => !excluded.includes(item.tweet_id))
      ?? excluded.map(id => randomVideos.find(item => item.tweet_id === id)).find(Boolean);
    return video ? send(200, video) : send(404, { detail: "No videos found" });
  }
  const postEndpoints = new Set([
    "/api/new_videos", "/api/videos", "/api/get_popular_videos",
    "/api/get_video_by_slug", "/api/get_video_details", "/api/get_download_link", "/api/similar_videos",
  ]);
  if (request.method !== "POST" || !postEndpoints.has(url.pathname)) {
    return send(404, { detail: "No fixture for this endpoint" });
  }
  let body = "";
  for await (const chunk of request) body += chunk;
  let query;
  try {
    query = JSON.parse(body);
  } catch {
    return send(400, { detail: "Invalid fixture request JSON" });
  }
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.max(1, Math.min(Number(query.limit) || 12, 1000));
  const skip = (page - 1) * limit;
  if (url.pathname === "/api/get_download_link") {
    if (!videos.some(video => video.tweet_id === query.tweet_id)) return send(404, { detail: "Video not found" });
    const port = Number(process.env.E2E_CATALOG_PORT || 8127);
    return send(200, { download_link: `http://127.0.0.1:${port}/fixture-video.mp4` });
  }
  if (url.pathname === "/api/get_video_by_slug" || url.pathname === "/api/get_video_details") {
    const video = videos.find(item => url.pathname === "/api/get_video_by_slug"
      ? item.title.toLowerCase().replaceAll(" ", "-") === query.slug
      : item.tweet_id === query.tweet_id);
    return video ? send(200, video) : send(404, { detail: "Video not found" });
  }
  if (url.pathname === "/api/get_popular_videos") {
    if (query.period === "year") return send(200, { videos: [videos[24]] });
    return send(200, { videos: videos.slice(0, limit) });
  }
  if (url.pathname === "/api/videos" || url.pathname === "/api/similar_videos") {
    const matches = videos.filter(video => video.tweet_id !== query.tweet_id);
    if (url.pathname === "/api/videos") {
      const sort = query.sort ?? "relevance";
      if (!["relevance", "newest", "popular"].includes(sort)) return send(422, { detail: "Invalid search sort" });
      if (sort !== "relevance") {
        const field = sort === "newest" ? "timestamp" : "views";
        matches.sort((a, b) => b[field] - a[field] || a.tweet_id.localeCompare(b.tweet_id));
      }
    }
    return send(200, {
      videos: matches.slice(skip, skip + limit), total: matches.length,
      has_more: skip + limit < matches.length, total_is_exact: true,
      ...(url.pathname === "/api/videos" ? { candidate_limit: 500, search_backend: "qdrant", fallback_used: false, total_is_exact: false } : {}),
    });
  }
  return send(200, { videos: videos.slice(skip, skip + limit), has_more: skip + limit < videos.length });
}).listen(Number(process.env.E2E_CATALOG_PORT || 8127), "127.0.0.1", () => {
  console.log(`Synthetic catalog fixture listening on 127.0.0.1:${process.env.E2E_CATALOG_PORT || 8127}`);
});
