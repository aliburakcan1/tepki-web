// Keep in sync with tepki-svc/app/user_agent.py. Classification only: bots are
// flagged in analytics, never blocked. In-app browsers (Telegram, Pinterest, Baidu...)
// are people; their crawlers already match on "bot"/"spider".
export const BOT_USER_AGENT_PATTERN =
  "(?<!cu)bot\\b|bot[/;_-]|crawl|spider|slurp|headless|lighthouse|pagespeed|" +
  "mediapartners|google-inspectiontool|googleother|google-extended|feedfetcher|" +
  "apis-google|lightpanda|meta-external|facebookexternal|facebookcatalog|" +
  "preview|embedly|whatsapp|skypeuripreview|slack-imgproxy|vkshare|" +
  "bitly|ia_archiver|archive\\.org|monitor|uptime|pingdom|statuscake|" +
  "site24x7|datadog|newrelicsynthetics|checkly|vercel|python|curl(?:/|\\b)|" +
  "wget(?:/|\\b)|httpx|aiohttp|axios|node-fetch|undici|okhttp|java/|" +
  "go-http-client|libwww|scrapy|phantomjs|selenium|puppeteer|playwright|" +
  "chatgpt|gptbot|claude|anthropic|perplexity|bytespider|petalbot|yandex\\.com/bots|" +
  "sogou|semrush|ahrefs|mj12|dataforseo|amazonbot|applebot|cohere|" +
  "diffbot|ccbot|timpibot|imagesift";

const BOT_USER_AGENT_RE = new RegExp(BOT_USER_AGENT_PATTERN, "i");

export function isBotUserAgent(userAgent: string | null | undefined): boolean {
  if (!userAgent?.trim()) return true;
  return BOT_USER_AGENT_RE.test(userAgent);
}
