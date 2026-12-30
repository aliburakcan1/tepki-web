const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");

test("sound sticker eligibility uses a finite positive duration up to five seconds", () => {
  const { isStickerDuration } = load("src/lib/sticker-duration.ts");
  for (const value of [0.001, 4.999, 5]) assert.equal(isStickerDuration(value), true);
  for (const value of [0, -1, 5.001, NaN, Infinity, "5", null, undefined]) {
    assert.equal(isStickerDuration(value), false);
  }
});

test("public previews render media-only blockquotes while admin previews retain full tweets", async () => {
  const previous = { window: global.window, document: global.document, MutationObserver: global.MutationObserver };
  const calls = [];
  let rendered = false;
  let notify = () => {};
  const makeNode = () => ({ dataset: {}, children: [], appendChild(child) { this.children.push(child); } });
  const element = { ...makeNode(), querySelector: () => (rendered ? {} : null) };
  global.document = { createElement: makeNode };
  global.MutationObserver = class { constructor(callback) { notify = callback; } observe() {} disconnect() {} };
  global.window = {
    setTimeout, clearTimeout,
    twttr: { widgets: {
      load: (target) => { calls.push(["load", target]); rendered = true; notify(); },
      createTweet: async (...args) => { calls.push(["tweet", ...args]); return element; },
    } },
  };
  try {
    const { renderVideo, renderTweet } = load("src/lib/twitter-widgets.ts");
    await renderVideo("123", element);
    const quote = element.children[0];
    assert.equal(quote.className, "twitter-tweet");
    assert.equal(quote.children.length, 1);
    assert.equal(quote.children[0].href, "https://twitter.com/x/status/123");
    assert.equal(quote.textContent, undefined);
    await renderTweet("456", element, { theme: "dark" });
    assert.deepEqual(calls, [
      ["load", element],
      ["tweet", "456", element, { theme: "dark", dnt: true }],
    ]);
  } finally {
    Object.assign(global, previous);
  }
});

test("source handles reject malformed or missing usernames", () => {
  const { isTwitterUsername } = load("src/lib/utils.ts");
  for (const value of ["fixture_source", "User_123", "a"]) assert.equal(isTwitterUsername(value), true);
  for (const value of [null, undefined, "", "bad/name", "@user", " user", "user\n", "a".repeat(16)]) {
    assert.equal(isTwitterUsername(value), false);
  }
});

test("click log proxy forwards the browser user agent only in its service header", async () => {
  const previousFetch = global.fetch;
  const previousApiBase = process.env.API_BASE_URL;
  const calls = [];
  process.env.API_BASE_URL = "https://service.example";
  global.fetch = async (url, options) => {
    calls.push({ url, options });
    return { ok: true, json: async () => ({ status: "logged" }) };
  };
  try {
    const { POST } = load(path.join("src", "app", "api", "log", "click", "route.ts"), {
      "next/server": { NextResponse: { json: (body, init) => ({ body, init }) } },
    });
    const event = { event_type: "page_view", session_id: "session-1", page: "/" };
    await POST({ json: async () => event, headers: new Headers({ "user-agent": "Googlebot/2.1" }) });
    await POST({ json: async () => event, headers: new Headers() });

    assert.equal(calls[0].url, "https://service.example/log/click");
    assert.equal(calls[0].options.headers["X-Client-User-Agent"], "Googlebot/2.1");
    assert.equal(calls[0].options.headers["X-Session-Id"], "session-1");
    assert.deepEqual(JSON.parse(calls[0].options.body), event);
    assert.equal(Object.hasOwn(calls[1].options.headers, "X-Client-User-Agent"), false);
  } finally {
    global.fetch = previousFetch;
    if (previousApiBase === undefined) delete process.env.API_BASE_URL;
    else process.env.API_BASE_URL = previousApiBase;
  }
});

test("event proxy forwards analytics identity and never fails the client", async () => {
  const previousFetch = global.fetch;
  const previousApiBase = process.env.API_BASE_URL;
  const calls = [];
  process.env.API_BASE_URL = "https://service.example";
  global.fetch = async (url, options) => {
    calls.push({ url, options });
    if (calls.length > 1) throw new Error("backend down");
    return { ok: true };
  };
  class FakeResponse { constructor(body, init) { this.status = init.status; } }
  try {
    const { POST } = load(path.join("src", "app", "api", "log", "event", "route.ts"), {
      "next/server": { NextResponse: FakeResponse },
    });
    const body = JSON.stringify({ action: "search_result_click", search_id: "abc", position: 2 });
    const headers = new Headers({
      "user-agent": "Mozilla/5.0", "x-tepki-visitor": "v-1", "x-tepki-session": "s-1",
      "x-tepki-user": "u_abc", "x-tepki-bot": "0", "x-tepki-internal": "1",
    });
    assert.equal((await POST({ text: async () => body, headers })).status, 204);
    assert.equal(calls[0].url, "https://service.example/log/event");
    assert.equal(calls[0].options.body, body);
    const sent = calls[0].options.headers;
    assert.equal(sent["X-Visitor-Id"], "v-1");
    assert.equal(sent["X-Session-Id"], "s-1");
    assert.equal(sent["X-User-Id"], "u_abc");
    assert.equal(sent["X-Is-Bot"], "0");
    assert.equal(sent["X-Is-Internal"], "1");
    assert.equal(sent["X-Client-User-Agent"], "Mozilla/5.0");

    assert.equal((await POST({ text: async () => body, headers: new Headers() })).status, 204);
    assert.equal(calls[1].options.headers["X-Is-Bot"], "0");
    assert.equal((await POST({ text: async () => "not json", headers: new Headers() })).status, 204);
    assert.equal((await POST({ text: async () => JSON.stringify({ page: "/" }), headers: new Headers() })).status, 204);
    assert.equal((await POST({ text: async () => "x".repeat(5000), headers: new Headers() })).status, 204);
    assert.equal((await POST({ text: async () => body, headers: new Headers({ "x-tepki-consent": "0" }) })).status, 204);
    assert.equal(calls.length, 2);
  } finally {
    global.fetch = previousFetch;
    if (previousApiBase === undefined) delete process.env.API_BASE_URL;
    else process.env.API_BASE_URL = previousApiBase;
  }
});

test("bot detection matches crawlers, previews and scripts but not real browsers", () => {
  const { isBotUserAgent } = load("src/lib/bot-detection.ts");
  for (const ua of [
    "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
    "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.2)",
    "Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 HeadlessChrome/120.0 Safari/537.36",
    "TelegramBot (like TwitterBot)", "Pinterest/0.2 (+https://www.pinterest.com/bot.html)",
    "Mozilla/5.0 (compatible; YandexImages/3.0; +http://yandex.com/bots)",
    "WhatsApp/2.23.20.0", "python-requests/2.31", "", null,
  ]) assert.equal(isBotUserAgent(ua), true, String(ua));
  for (const ua of [
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
    "Mozilla/5.0 (Linux; Android 14) Chrome/124.0 Mobile Safari/537.36 Telegram-Android/10.12",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) Mobile/15E148 [Pinterest/iOS]",
  ]) assert.equal(isBotUserAgent(ua), false, ua);
});

test("filter-only searches are labelled as search pages", () => {
  const { pageType } = load("src/lib/analytics.ts");
  assert.equal(pageType("/", "?program=Test"), "search");
  assert.equal(pageType("/", "?query=kedi"), "search");
  assert.equal(pageType("/", "?page=2"), "home");
  assert.equal(pageType("/popular"), "popular");
});

test("analytics identity issues ids to browsers, migrates legacy ids and respects consent", async () => {
  const identity = load("src/lib/analytics-identity.ts");
  const browser = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/124.0 Safari/537.36";
  let next = 0;
  const resolve = (cookies, options = {}) => identity.resolveIdentity({
    cookie: name => cookies[name], userAgent: browser, consentRequired: false, newId: () => `id-${++next}`, ...options,
  });

  const fresh = resolve({});
  assert.equal(fresh.visitorId, "id-1");
  assert.equal(fresh.sessionId, "id-2");
  assert.deepEqual(fresh.set.map(cookie => [cookie.name, cookie.maxAge]), [["tepki_vid", 31536000], ["tepki_sid", 1800]]);

  const legacy = "0F8FAD5B-D9CB-469F-A165-70867728950E";
  const migrated = resolve({ tepki_user_id: legacy });
  assert.equal(migrated.visitorId, legacy.toLowerCase());
  assert.deepEqual(migrated.remove, ["tepki_user_id"]);
  // A legacy Firebase uid must never become the anonymous visitor id.
  assert.equal(resolve({ tepki_user_id: "example-firebase-uid" }).visitorId.startsWith("id-"), true);

  const returning = resolve({ tepki_vid: "v-1", tepki_sid: "s-1", tepki_uid: "uid-1", tepki_internal: "1" });
  assert.deepEqual([returning.visitorId, returning.sessionId, returning.uid, returning.isInternal], ["v-1", "s-1", "uid-1", true]);
  assert.deepEqual(returning.set.map(cookie => cookie.name), ["tepki_sid"]);

  const bot = resolve({}, { userAgent: "Googlebot/2.1" });
  assert.equal(bot.isBot, true);
  assert.deepEqual(bot.set, []);
  assert.equal(bot.visitorId, undefined);

  const noConsent = resolve({ tepki_vid: "v-1", tepki_sid: "s-1" }, { consentRequired: true });
  assert.equal(noConsent.visitorId, undefined);
  assert.equal(noConsent.consentDenied, true);
  const deniedUser = resolve({ tepki_uid: "uid-1", tepki_internal: "1" }, { consentRequired: true });
  assert.equal(deniedUser.uid, undefined);
  assert.deepEqual(deniedUser.remove, ["tepki_uid", "tepki_internal"]);
  assert.deepEqual(noConsent.remove, ["tepki_vid", "tepki_sid"]);
  assert.equal(resolve({ tepki_consent: "granted" }, { consentRequired: true }).set.length, 2);

  const hashed = await identity.hashUserId("uid-1", "secret");
  assert.match(hashed, /^u_[0-9a-f]{24}$/);
  assert.equal(hashed, await identity.hashUserId("uid-1", "secret"));
  assert.notEqual(hashed, await identity.hashUserId("uid-1", "other"));
  assert.notEqual(hashed, await identity.hashUserId("uid-1", undefined));
});

test("traffic attribution captures referrer host and supported UTM values once per tab session", () => {
  const { getTrafficAttribution, claimFirstPageViewAttribution } = load("src/lib/traffic-attribution.ts");
  const metadata = getTrafficAttribution(
    "https://social.example/path?private=not-logged",
    "?utm_source=x&utm_medium=social&utm_campaign=launch&utm_term=ignored",
  );
  assert.deepEqual(metadata, {
    referrer: "social.example",
    utm_source: "x",
    utm_medium: "social",
    utm_campaign: "launch",
  });
  assert.deepEqual(getTrafficAttribution("", "?query=not-logged"), {});

  const values = new Map();
  global.sessionStorage = {
    getItem: key => values.get(key) || null,
    setItem: (key, value) => values.set(key, value),
  };
  const originalWarn = console.warn;
  const warnings = [];
  console.warn = (...args) => warnings.push(args);
  try {
    assert.equal(claimFirstPageViewAttribution(), true);
    assert.equal(claimFirstPageViewAttribution(), false);
    global.sessionStorage = {
      getItem() {
        throw new Error("storage blocked");
      },
      setItem() {},
    };
    assert.equal(claimFirstPageViewAttribution(), false);
    assert.equal(warnings.length, 1);
  } finally {
    delete global.sessionStorage;
    console.warn = originalWarn;
  }
});

function load(relative, overrides = {}) {
  const filename = path.resolve(__dirname, "..", relative);
  const source = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const instance = new Module(filename, module);
  instance.filename = filename;
  instance.paths = Module._nodeModulePaths(path.dirname(filename));
  const originalRequire = instance.require.bind(instance);
  instance.require = id => {
    if (Object.hasOwn(overrides, id)) return overrides[id];
    if (id === "./search-filters" || id === "@/lib/search-filters") {
      return load(path.join("src", "lib", "search-filters.ts"));
    }
    const local = id.startsWith("@/") ? path.resolve(__dirname, "..", "src", id.slice(2))
      : id.startsWith(".") ? path.resolve(path.dirname(filename), id) : null;
    const resolved = local && [".ts", ".tsx"].map(ext => local + ext).find(candidate => fs.existsSync(candidate));
    if (resolved) return load(path.relative(path.resolve(__dirname, ".."), resolved), overrides);
    return originalRequire(id);
  };
  instance._compile(source, filename);
  return instance.exports;
}

test("page views are tracked once auth resolves, with first-view attribution and identity sync", () => {
  const previousWindow = global.window;
  const previousDocument = global.document;
  const previousIdleCallback = global.requestIdleCallback;
  const effects = [];
  const events = [];
  const synced = [];
  global.window = {
    location: { search: "?q=fixture&utm_source=test" },
    requestIdleCallback: callback => { callback(); return 1; },
    addEventListener() {}, removeEventListener() {},
  };
  global.document = { readyState: "complete", referrer: "https://example.test/" };
  global.requestIdleCallback = global.window.requestIdleCallback;
  try {
    const { ActivityTracker } = load(path.join("src", "components", "activity-tracker.tsx"), {
      react: { useEffect: callback => { effects.push(callback); }, useRef: current => ({ current }) },
      "next/navigation": { usePathname: () => "/", useSearchParams: () => new URLSearchParams("q=fixture") },
      "@/lib/analytics": {
        track: (action, fields) => { events.push([action, fields]); },
        syncAnalyticsIdentity: (...args) => { synced.push(args); },
      },
      "@/context/auth-provider": { useAuth: () => ({ user: { uid: "uid-1" }, loading: false, isAdmin: true }) },
      "@/lib/traffic-attribution": {
        claimFirstPageViewAttribution: () => true,
        getTrafficAttribution: () => ({ referrer: "example.test", utm_source: "test" }),
      },
    });
    ActivityTracker();
    effects.forEach(effect => effect());
    effects.forEach(effect => effect()); // token refresh: no second page view
    assert.deepEqual(synced, [["uid-1", true], ["uid-1", true]]);
    assert.deepEqual(events, [["page_view", { query: "fixture", referrer_host: "example.test", utm_source: "test" }]]);
  } finally {
    if (previousWindow === undefined) delete global.window;
    else global.window = previousWindow;
    if (previousDocument === undefined) delete global.document;
    else global.document = previousDocument;
    if (previousIdleCallback === undefined) delete global.requestIdleCallback;
    else global.requestIdleCallback = previousIdleCallback;
  }
});

test("click logging maps legacy click types to product events", () => {
  const events = [];
  const previousWindow = global.window;
  global.window = { location: { search: "?q=kedi" } };
  try {
    const { useActivityLogger } = load(path.join("src", "hooks", "use-activity-logger.ts"), {
      react: { useCallback: callback => callback },
      "@/lib/analytics": {
        track: (action, fields) => events.push([action, fields]),
        currentQuery: () => "kedi",
      },
    });
    const { logClick } = useActivityLogger();
    logClick("video_card_click", "123", { source: "video_card", position: 3, search_id: "s1" });
    logClick("video_card_click", "123", { source: "video_card", position: 3 });
    logClick("favorite_click", "123", { action: "remove", position: 0 });
    logClick("download_click", "123", { sort: "popular" });
    assert.deepEqual(events.map(([action]) => action), ["search_result_click", "video_click", "unfavorite", "download"]);
    assert.deepEqual(events[0][1], {
      tweet_id: "123", position: 3, source: "video_card", search_id: "s1", query: "kedi", props: {},
    });
    assert.deepEqual(events[3][1].props, { sort: "popular" });
  } finally {
    if (previousWindow === undefined) delete global.window;
    else global.window = previousWindow;
  }
});

test("public server searches forward sorting and candidate scope", async () => {
  const previousFetch = global.fetch;
  const bodies = [];
  global.fetch = async (_url, options) => {
    bodies.push(JSON.parse(options.body));
    return {
      ok: true, status: 200,
      json: async () => ({ videos: [], total: 0, has_more: false, candidate_limit: 77, search_id: "abc123" }),
    };
  };
  const shared = { "./video-labels": { videoLabels: () => [] } };
  try {
    const server = load(path.join("src", "lib", "api-server.ts"), {
      ...shared,
      "next/headers": { cookies: async () => ({ get: () => undefined }), headers: async () => new Headers() },
      "./backend-headers": { backendHeaders: () => new Headers() },
    });
    const result = await server.searchVideos("A name", 2, 12, "popular");
    assert.equal(result.candidate_limit, 77);
    assert.equal(result.search_id, "abc123");
    assert.deepEqual(bodies[0], { query: "A name", page: 2, limit: 12, sort: "popular" });
  } finally { global.fetch = previousFetch; }
});

test("filter links open category filter URLs and filter URLs are always parsed", () => {
  const filters = load(path.join("src", "lib", "search-filters.ts"));
  assert.deepEqual(filters.readSearchFilters(new URLSearchParams("people=Ada")), { people: ["Ada"] });
  assert.equal(filters.filterHref("program", "A & B"), "/?program=A+%26+B");
});

test("filter URLs preserve query and sort, reset pages, and reject malformed values", () => {
  const filters = load(path.join("src", "lib", "search-filters.ts"));
  const params = new URLSearchParams("query=tepki&sort=popular&page=4&people=Ada&program=Cafe%CC%81");
  assert.deepEqual(filters.readSearchFilters(params), { people: ["Ada"], program: ["Caf\u00e9"] });
  const next = filters.writeSearchFilters(params, { people: ["Ada", "Grace"], sport: ["Football"] });
  assert.equal(next.get("query"), "tepki");
  assert.equal(next.get("sort"), "popular");
  assert.equal(next.has("page"), false);
  assert.deepEqual(filters.readSearchFilters(next), { people: ["Ada", "Grace"], sport: ["Football"] });
  assert.equal(filters.filterHref("program", "A & B"), "/?program=A+%26+B");
  for (const query of ["people=", "people=-", `sport=${"x".repeat(101)}`, Array(6).fill("people=Ada").join("&")]) {
    assert.throws(() => filters.readSearchFilters(new URLSearchParams(query)), filters.InvalidSearchFilters);
  }
  assert.throws(() => filters.writeSearchFilters(params, { unknown: ["x"] }), filters.InvalidSearchFilters);
  assert.throws(() => filters.writeSearchFilters(params, { people: "Ada" }), filters.InvalidSearchFilters);
});

test("filter search forwards the parsed URL shape and vocabulary failures remain errors", async () => {
  const previousFetch = global.fetch;
  const calls = [];
  let response = { field: "people", items: [{ value: "Ada", count: 2 }], total: 1, has_more: false };
  global.fetch = async (url, options) => {
    calls.push([url, options]);
    return { ok: true, status: 200, json: async () => options.method === "POST"
      ? { videos: [], total: 0, has_more: false } : response };
  };
  try {
    const filters = load(path.join("src", "lib", "search-filters.ts"));
    const server = load(path.join("src", "lib", "api-server.ts"), {
      "./video-labels": { videoLabels: () => [] },
      "./backend-headers": { backendHeaders: () => new Headers() },
      "next/headers": { cookies: async () => ({ get: () => undefined }), headers: async () => new Headers() },
    });
    const parsed = filters.readSearchFilters(new URLSearchParams("people=Ada&people=Grace&sport=Football"));
    await server.searchVideos("", 2, 12, "newest", parsed);
    assert.deepEqual(JSON.parse(calls[0][1].body), {
      query: "", page: 2, limit: 12, sort: "newest", filters: parsed,
    });
    assert.equal((await server.getFilterVocabulary("people", "Ad", 2)).items[0].count, 2);
    assert.ok(calls[1][0].endsWith("/api/filter-vocabulary?field=people&q=Ad&page=2&limit=20"));
    assert.equal(calls[1][1].cache, "no-store");
    response = { ...response, items: [{ value: "Ada", count: -1 }] };
    await assert.rejects(server.getFilterVocabulary("people"), /Invalid filter vocabulary/);
    global.fetch = async () => ({ ok: false, status: 503 });
    await assert.rejects(server.getFilterVocabulary("people"), /request failed/);
    await assert.rejects(server.getFilterVocabulary("unknown"), /Invalid filter vocabulary request/);
  } finally { global.fetch = previousFetch; }
});

test("random discovery forwards bounded exclusions and distinguishes empty from failed requests", async () => {
  const previousFetch = global.fetch;
  const calls = [];
  let status = 200;
  global.fetch = async (url, options) => {
    calls.push([url, options]);
    return { ok: status === 200, status, json: async () => ({ tweet_id: "123", title: "Synthetic" }) };
  };
  try {
    const { getRandomVideo } = load(path.join("src", "lib", "api-server.ts"), {
      "./video-labels": { videoLabels: () => [] },
      "next/headers": { cookies: async () => ({ get: () => undefined }), headers: async () => new Headers() },
      "./backend-headers": { backendHeaders: () => new Headers() },
    });
    assert.equal((await getRandomVideo(["1", "2"])).id, "123");
    assert.ok(calls[0][0].endsWith("/api/get_random_reaction?exclude_ids=1&exclude_ids=2"));
    assert.equal(calls[0][1].cache, "no-store");
    assert.equal(calls[0][1].next, undefined);
    await assert.rejects(getRandomVideo(Array(51).fill("1")), /Invalid random/);
    await assert.rejects(getRandomVideo(["bad"]), /Invalid random/);
    status = 404;
    assert.equal(await getRandomVideo(), null);
    status = 500;
    await assert.rejects(getRandomVideo(), /request failed/);
    global.fetch = async () => { throw new Error("Offline"); };
    await assert.rejects(getRandomVideo(), /request failed/);
    global.fetch = async () => ({ ok: true, status: 200, json: async () => ({ tweet_id: "bad" }) });
    await assert.rejects(getRandomVideo(), /Invalid random video response/);
  } finally { global.fetch = previousFetch; }
});

test("admin access follows verified token claims and resets on account changes", async () => {
  const states = [];
  let index = 0;
  let effect;
  let listener;
  const previousStorage = global.localStorage;
  global.localStorage = { setItem() {}, removeItem() {} };
  const { AuthProvider } = load(path.join("src", "context", "auth-provider.tsx"), {
    react: {
      createContext: () => ({ Provider: "provider" }),
      useEffect: fn => { effect = fn; },
      useState: initial => {
        const slot = index++;
        if (!(slot in states)) states[slot] = initial;
        return [states[slot], value => { states[slot] = value; }];
      },
    },
    "@/lib/firebase": { auth: {} },
    "firebase/auth": { onIdTokenChanged: (_auth, callback) => { listener = callback; return () => {}; } },
  });
  const render = () => { index = 0; return AuthProvider({ children: null }).props.value; };
  const account = (uid, admin) => ({
    uid, email: null, displayName: null, photoURL: null,
    getIdTokenResult: async () => ({ claims: { admin } }),
  });
  try {
    assert.equal(render().isAdmin, false);
    const cleanup = effect();
    for (const [claim, expected] of [[true, true], [false, false], ["true", false], [undefined, false]]) {
      await listener(account("user", claim));
      assert.equal(render().isAdmin, expected);
    }
    await listener(account("admin", true));
    assert.equal(render().isAdmin, true);
    let finish;
    const pending = listener({ ...account("other", false), getIdTokenResult: () => new Promise(resolve => { finish = resolve; }) });
    assert.equal(render().isAdmin, false);
    await listener(null);
    finish({ claims: { admin: true } });
    await pending;
    assert.equal(render().user, null);
    assert.equal(render().isAdmin, false);
    cleanup();
  } finally { global.localStorage = previousStorage; }
});

test("annotation links appear only for signed-in administrators", () => {
  const React = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");
  let identity;
  const wrapper = ({ children }) => React.createElement("div", null, children);
  const overrides = {
    "next/link": { __esModule: true, default: ({ href, children }) => React.createElement("a", { href }, children) },
    "next/navigation": { usePathname: () => "/" },
    "@/context/auth-provider": { useAuth: () => identity },
    "@/context/language-provider": { useLanguage: () => ({
      t: { header: {}, annotation: { title: "Add", startRevision: "Edit" } }, language: "tr",
    }) },
    "@/components/ui/avatar": { Avatar: wrapper, AvatarFallback: wrapper, AvatarImage: () => null },
    "@/components/ui/button": { Button: wrapper },
    "@/components/ui/dropdown-menu": Object.fromEntries([
      "DropdownMenu", "DropdownMenuContent", "DropdownMenuItem", "DropdownMenuLabel",
      "DropdownMenuSeparator", "DropdownMenuTrigger",
    ].map(key => [key, wrapper])),
    "@/lib/utils": { cn: () => "", isTwitterUsername: load("src/lib/utils.ts").isTwitterUsername },
    "../logo": { Logo: () => null },
    "@/hooks/use-activity-logger": { useActivityLogger: () => ({ logClick() {} }) },
    "@/lib/constants": { CATEGORY_EMOJIS: {} },
    "lucide-react": { LogOut: () => null, Star: () => null },
  };
  const { Header } = load(path.join("src", "components", "layout", "header.tsx"), overrides);
  const { VideoDetailHeader } = load(path.join("src", "app", "(app)", "video", "[slug]", "video-detail-header.tsx"), overrides);
  for (const [user, loading, isAdmin, expected] of [
    [null, false, false, 0],
    [{ uid: "member" }, false, false, 0],
    [{ uid: "admin" }, true, true, 0],
    [{ uid: "admin" }, false, true, 2],
  ]) {
    identity = { user, loading, isAdmin };
    const header = renderToStaticMarkup(React.createElement(Header));
    assert.equal((header.match(/href="\/annotate"/g) || []).length, expected);
    const detail = renderToStaticMarkup(React.createElement(VideoDetailHeader, { video: { tweet_id: "123", title: "Test" } }));
    assert.equal(detail.includes('href="/annotate/123"'), expected > 0);
  }
});

test("annotation proxy only forwards allowlisted authenticated requests", async () => {
  const { NextRequest } = require("next/server");
  const { GET, POST, PUT } = load(path.join("src", "app", "api", "annotations", "[...path]", "route.ts"));
  const context = value => ({ params: Promise.resolve({ path: value.split("/") }) });
  const previousFetch = global.fetch;
  const previousBase = process.env.API_BASE_URL;
  const previousPublic = process.env.NEXT_PUBLIC_API_BASE_URL;
  const calls = [];
  global.fetch = async (url, options) => {
    if (url.endsWith("/me")) return Response.json({ is_admin: true, schema_version: 2 });
    calls.push({ url, options });
    return Response.json({ values: ["cat"] });
  };
  try {
    process.env.API_BASE_URL = "http://annotation-backend.invalid";
    const anonymous = await GET(new NextRequest("http://localhost/api/annotations/me"), context("me"));
    assert.equal(anonymous.status, 401);
    const invalid = await POST(new NextRequest("http://localhost/api/annotations/admin/login", { method: "POST" }), context("admin/login"));
    assert.equal(invalid.status, 404);
    assert.equal(calls.length, 0);
    const headers = { Authorization: "Bearer test-token", "Content-Type": "application/json", "X-Annotation-Schema-Version": "2" };
    const result = await GET(new NextRequest("http://localhost/api/annotations/vocabulary?field=tags&q=cat", { headers }), context("vocabulary"));
    assert.equal(result.status, 200);
    assert.equal(result.headers.get("cache-control"), "no-store");
    assert.equal(calls[0].url, "http://annotation-backend.invalid/api/annotations/vocabulary?field=tags&q=cat");
    assert.equal(calls[0].options.headers.Authorization, "Bearer test-token");
    assert.equal(calls[0].options.headers["X-Annotation-Schema-Version"], "2");
    const saved = await PUT(new NextRequest("http://localhost/api/annotations/drafts/123", {
      method: "PUT", headers, body: JSON.stringify({ revision: 1 }),
    }), context("drafts/123"));
    assert.equal(saved.status, 200);
    assert.deepEqual(JSON.parse(calls[1].options.body), { revision: 1 });
    const oversized = await PUT(new NextRequest("http://localhost/api/annotations/drafts/123", {
      method: "PUT", headers, body: "x".repeat(64001),
    }), context("drafts/123"));
    assert.equal(oversized.status, 413);
    assert.equal(calls.length, 2);
    const catalog = await GET(new NextRequest("http://localhost/api/annotations/catalog?page=2&q=cat%20%26%20dog", { headers }), context("catalog"));
    assert.equal(catalog.status, 200);
    assert.equal(calls[2].url, "http://annotation-backend.invalid/api/annotations/catalog?page=2&q=cat%20%26%20dog");
    assert.equal(calls[2].options.headers.Authorization, headers.Authorization);
    assert.equal(catalog.headers.get("cache-control"), "no-store");
    const suggested = await POST(new NextRequest("http://localhost/api/annotations/suggestions", {
      method: "POST", headers, body: JSON.stringify({ tweet_id: "123", text: "kedi" }),
    }), context("suggestions"));
    assert.equal(suggested.status, 200);
    assert.equal(calls[3].url, "http://annotation-backend.invalid/api/annotations/suggestions");
    assert.deepEqual(JSON.parse(calls[3].options.body), { tweet_id: "123", text: "kedi" });
    const marked = await PUT(new NextRequest("http://localhost/api/annotations/trending/123", {
      method: "PUT", headers, body: JSON.stringify({ trending: true }),
    }), context("trending/123"));
    assert.equal(marked.status, 200);
    assert.equal(calls[4].url, "http://annotation-backend.invalid/api/annotations/trending/123");
    assert.deepEqual(JSON.parse(calls[4].options.body), { trending: true });
    global.fetch = async url => url.endsWith("/me")
      ? Response.json({ schema_version: 2 })
      : Response.json({ detail: "Revision conflict" }, { status: 409 });
    const conflict = await PUT(new NextRequest("http://localhost/api/annotations/drafts/123", {
      method: "PUT", headers, body: JSON.stringify({ revision: 1 }),
    }), context("drafts/123"));
    assert.equal(conflict.status, 409);
    assert.deepEqual(await conflict.json(), { detail: "Revision conflict" });
    const outdated = await PUT(new NextRequest("http://localhost/api/annotations/drafts/123", {
      method: "PUT", headers: { Authorization: headers.Authorization }, body: "{}",
    }), context("drafts/123"));
    assert.equal(outdated.status, 409);
    assert.match((await outdated.json()).detail, /Refresh/);
    const legacyCalls = [];
    global.fetch = async url => { legacyCalls.push(url); return Response.json({ is_admin: true }); };
    const legacyBackend = await POST(new NextRequest("http://localhost/api/annotations/contributions/id/submit", {
      method: "POST", headers, body: JSON.stringify({ revision: 1 }),
    }), context("contributions/id/submit"));
    assert.equal(legacyBackend.status, 409);
    assert.deepEqual(legacyCalls, ["http://annotation-backend.invalid/api/annotations/me"]);
    delete process.env.API_BASE_URL;
    delete process.env.NEXT_PUBLIC_API_BASE_URL;
    const unavailable = await GET(new NextRequest("http://localhost/api/annotations/me", { headers }), context("me"));
    assert.equal(unavailable.status, 503);
  } finally {
    global.fetch = previousFetch;
    if (previousBase === undefined) delete process.env.API_BASE_URL; else process.env.API_BASE_URL = previousBase;
    if (previousPublic === undefined) delete process.env.NEXT_PUBLIC_API_BASE_URL; else process.env.NEXT_PUBLIC_API_BASE_URL = previousPublic;
  }
});

test("annotation client validates responses, preserves IDs and surfaces conflicts", async () => {
  const identity = { currentUser: null };
  const { annotationApi, AnnotationRequestError } = load(path.join("src", "lib", "annotations.ts"), { "@/lib/firebase": { auth: identity } });
  await assert.rejects(annotationApi.me(), error => error instanceof AnnotationRequestError && error.status === 401);
  identity.currentUser = { getIdToken: async () => "firebase-id-token" };
  const previousFetch = global.fetch;
  const calls = [];
  try {
    global.fetch = async (url, options) => {
      calls.push({ url, options });
      return Response.json({ tweet_id: "18446744073709551615" });
    };
    const resolved = await annotationApi.resolve("18446744073709551615");
    assert.equal(resolved.tweet_id, "18446744073709551615");
    assert.equal(calls[0].options.headers.Authorization, "Bearer firebase-id-token");
    assert.equal(calls[0].options.headers["X-Annotation-Schema-Version"], "2");
    assert.deepEqual(JSON.parse(calls[0].options.body), { input: "18446744073709551615" });
    global.fetch = async (url, options) => {
      calls.push({ url, options });
      return Response.json({ tweet_id: "123", trending: true });
    };
    assert.equal((await annotationApi.setTrending("123", true)).trending, true);
    assert.deepEqual(JSON.parse(calls[1].options.body), { trending: true });
    global.fetch = async () => Response.json({ tweet_id: "123", trending: "true" });
    await assert.rejects(annotationApi.setTrending("123", true), /invalid response/);
    global.fetch = async () => Response.json({ tweet_id: 123 });
    await assert.rejects(annotationApi.resolve("123"), /invalid response/);
    global.fetch = async () => Response.json({ detail: "Revision conflict" }, { status: 409 });
    await assert.rejects(annotationApi.publish("id", 1), error => error instanceof AnnotationRequestError && error.status === 409 && error.message === "Revision conflict");
  } finally { global.fetch = previousFetch; }
});

test("alias client and proxy preserve revisions and reject invalid responses", async () => {
  const { annotationApi, AnnotationRequestError } = load(path.join("src", "lib", "annotations.ts"), {
    "@/lib/firebase": { auth: { currentUser: { getIdToken: async () => "synthetic-id-token" } } },
  });
  const item = {
    id: "000000000000000000000003", canonical_name: "Real name", aliases: ["Stage name"],
    revision: 3, updated_at: "2026-11-28T00:00:00Z",
  };
  const previousFetch = global.fetch;
  const previousBase = process.env.API_BASE_URL;
  const calls = [];
  try {
    global.fetch = async (url, options) => {
      calls.push({ url, options });
      return Response.json(url.includes("/delete") ? { deleted: true } : item);
    };
    assert.deepEqual(await annotationApi.saveAlias("Real name", ["Stage name"], item), item);
    assert.deepEqual(JSON.parse(calls[0].options.body), {
      canonical_name: "Real name", aliases: ["Stage name"], revision: 3,
    });
    await annotationApi.deleteAlias(item);
    assert.deepEqual(JSON.parse(calls[1].options.body), { revision: 3 });
    global.fetch = async () => Response.json({ items: [item], has_more: false });
    assert.deepEqual((await annotationApi.aliases(2, "stage")).items, [item]);
    global.fetch = async () => Response.json({ ...item, revision: "3" });
    await assert.rejects(annotationApi.saveAlias("Real name", ["Stage name"], item), /invalid response/);
    global.fetch = async () => Response.json({ detail: "Mapping changed" }, { status: 409 });
    await assert.rejects(annotationApi.deleteAlias(item),
      error => error instanceof AnnotationRequestError && error.status === 409 && error.message === "Mapping changed");

    const { NextRequest } = require("next/server");
    const proxy = load(path.join("src", "app", "api", "annotations", "[...path]", "route.ts"));
    process.env.API_BASE_URL = "http://alias-backend.invalid";
    const forwarded = [];
    global.fetch = async (url, options) => {
      if (url.endsWith("/me")) return Response.json({ schema_version: 2 });
      forwarded.push({ url, options });
      return Response.json(item);
    };
    const headers = { Authorization: "Bearer synthetic-id-token", "X-Annotation-Schema-Version": "2" };
    for (const [method, target] of [["POST", "aliases"], ["PUT", `aliases/${item.id}`], ["POST", `aliases/${item.id}/delete`]]) {
      const response = await proxy[method](new NextRequest(`http://localhost/api/annotations/${target}`, {
        method, headers, body: JSON.stringify({ revision: 3 }),
      }), { params: Promise.resolve({ path: target.split("/") }) });
      assert.equal(response.status, 200);
    }
    assert.equal(forwarded.length, 3);
    assert.equal(forwarded[1].options.method, "PUT");
    assert.deepEqual(JSON.parse(forwarded[2].options.body), { revision: 3 });
  } finally {
    global.fetch = previousFetch;
    if (previousBase === undefined) delete process.env.API_BASE_URL; else process.env.API_BASE_URL = previousBase;
  }
});

test("admin editor publishes immediately and can start a new revision", async () => {
  const React = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");
  const copy = load(path.join("src", "lib", "annotation-copy.ts")).annotationCopy.en;
  const empty = { title: "", content: "", people: [], tags: [], program: "", music: "", animal: "", sport: "" };
  const slots = [];
  let index = 0;
  let effects = [];
  let buttons = [];
  let form;
  let checkbox;
  let failTrending = false;
  const calls = [];
  const hook = initial => {
    const slot = index++;
    if (!(slot in slots)) slots[slot] = initial;
    return [slots[slot], value => { slots[slot] = typeof value === "function" ? value(slots[slot]) : value; }];
  };
  let current = null;
  const { AnnotationEditor } = load(path.join("src", "components", "annotations", "annotation-editor.tsx"), {
    react: {
      useState: hook,
      useRef: initial => hook({ current: initial })[0],
      useCallback: fn => fn,
      useEffect: fn => { effects.push(fn); },
    },
    "next/link": { __esModule: true, default: ({ children }) => React.createElement("a", null, children) },
    "./annotation-fields": { AnnotationFieldsForm: props => { form = props; return null; } },
    "./annotation-preview": { AnnotationPreview: () => null },
    "./annotation-shell": { AnnotationError: ({ message }) => React.createElement("p", null, message) },
    "./annotation-suggestions": { AnnotationSuggestions: () => null },
    "next/navigation": { useRouter: () => ({ push: () => {} }) },
    "@/components/ui/input": { Input: () => null },
    "@/components/ui/checkbox": { Checkbox: props => { checkbox = props; return null; } },
    "@/components/ui/button": { Button: props => { buttons.push(props); return React.createElement("button", null, props.children); } },
    "@/context/language-provider": { useLanguage: () => ({ t: { annotation: copy } }) },
    "@/lib/annotations": {
      emptyAnnotation: empty,
      AnnotationRequestError: class extends Error {},
      annotationApi: {
        editor: async () => ({ tweet_id: "123", published: null, contribution: null, is_trending: false }),
        setTrending: async (id, trending) => {
          if (failTrending) throw new Error("Trending failed");
          return { tweet_id: id, trending };
        },
        save: async (id, fields, revision) => {
          calls.push({ action: "save", id, fields, revision });
          current = { id: "contribution", fields, status: "draft", revision: (revision ?? 0) + 1 };
          return current;
        },
        publish: async (id, revision) => {
          calls.push({ action: "publish", id, revision });
          current = { ...current, status: "approved", revision: revision + 1 };
          return current;
        },
      },
    },
  });
  const render = () => {
    index = 0; effects = []; buttons = [];
    return renderToStaticMarkup(React.createElement(AnnotationEditor, { tweetId: "123" }));
  };
  render();
  effects[0]();
  await new Promise(resolve => setImmediate(resolve));
  render();
  assert.equal(checkbox.checked, false);
  checkbox.onCheckedChange(true);
  await new Promise(resolve => setImmediate(resolve));
  render();
  assert.equal(checkbox.checked, true);
  failTrending = true;
  checkbox.onCheckedChange(false);
  await new Promise(resolve => setImmediate(resolve));
  assert.match(render(), /Trending failed/);
  assert.equal(checkbox.checked, true);
  await buttons.find(button => button.children === copy.submit).onClick();
  render();
  assert.equal(form.titleError, copy.required);
  assert.equal(calls.length, 0);
  form.onChange({ ...empty, title: "First" });
  render();
  assert.equal(form.titleError, "");
  await buttons.find(button => button.children === copy.submit).onClick();
  assert.match(render(), /saved to the database and published/);
  assert.equal(form.disabled, true);
  buttons.find(button => button.children === copy.startRevision).onClick();
  render();
  assert.equal(form.disabled, false);
  assert.equal(form.fields.title, "First");
  form.onChange({ ...empty, title: "Second" });
  render();
  await buttons.find(button => button.children === copy.submit).onClick();
  render();
  assert.equal(form.disabled, true);
  assert.deepEqual(calls.map(call => call.action), ["save", "publish", "save", "publish"]);
  assert.deepEqual(calls.filter(call => call.action === "save").map(call => call.revision), [null, 2]);
});

test("editor prefills current published fields but restores unpublished drafts first", async () => {
  const React = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");
  const copy = load(path.join("src", "lib", "annotation-copy.ts")).annotationCopy.en;
  const base = { title: "Current published title", content: "Dialogue", people: ["Person"], tags: ["Tag"], program: "Show", music: "Song", animal: "Cat", sport: "Sport" };
  for (const status of [null, "draft", "pending", "approved", "rejected"]) {
    const slots = [];
    let index = 0;
    let effects = [];
    let form;
    const contribution = status ? { id: "c", revision: 1, status, fields: { ...base, title: "My private version" } } : null;
    const hook = initial => {
      const slot = index++;
      if (!(slot in slots)) slots[slot] = initial;
      return [slots[slot], value => { slots[slot] = typeof value === "function" ? value(slots[slot]) : value; }];
    };
    const { AnnotationEditor } = load(path.join("src", "components", "annotations", "annotation-editor.tsx"), {
      react: { useState: hook, useRef: initial => hook({ current: initial })[0], useCallback: fn => fn, useEffect: fn => { effects.push(fn); } },
      "next/link": { __esModule: true, default: ({ children }) => React.createElement("a", null, children) },
      "./annotation-fields": {
        AnnotationFieldsForm: props => { form = props; return null; },
      },
      "./annotation-preview": { AnnotationPreview: () => null },
      "./annotation-shell": { AnnotationError: () => null },
      "./annotation-suggestions": { AnnotationSuggestions: () => null },
      "next/navigation": { useRouter: () => ({ push: () => {} }) },
      "@/components/ui/input": { Input: () => null },
      "@/components/ui/checkbox": { Checkbox: () => null },
      "@/components/ui/button": { Button: ({ children }) => React.createElement("button", null, children) },
      "@/context/language-provider": { useLanguage: () => ({ t: { annotation: copy } }) },
      "@/lib/annotations": { emptyAnnotation: base, annotationApi: { editor: async () => ({ published: base, contribution }) } },
    });
    const render = () => { index = 0; effects = []; return renderToStaticMarkup(React.createElement(AnnotationEditor, { tweetId: "123" })); };
    render(); effects[0]();
    await new Promise(resolve => setImmediate(resolve));
    const html = render();
    const expected = status === "draft" || status === "pending" ? contribution.fields : base;
    assert.deepEqual(form.fields, expected);
    assert.ok(html.includes(copy.editTitle));
    assert.equal(html.includes(copy.draftRestored), status === "draft" || status === "pending");
  }
});

test("annotation form shows contextual fields inline in the same form", () => {
  const React = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");
  const copy = load(path.join("src", "lib", "annotation-copy.ts")).annotationCopy.en;
  const { AnnotationFieldsForm } = load(path.join("src", "components", "annotations", "annotation-fields.tsx"), {
    "lucide-react": { X: () => null },
    "@/components/ui/input": { Input: props => React.createElement("input", props) },
    "@/components/ui/textarea": { Textarea: props => React.createElement("textarea", props) },
    "@/components/ui/label": { Label: ({ children, ...props }) => React.createElement("label", props, children) },
    "@/context/language-provider": { useLanguage: () => ({ t: { annotation: copy } }) },
    "@/lib/annotations": { annotationApi: {} },
  });
  const fields = { title: "T", content: "", people: [], tags: [], program: ["Show"], music: ["Song"], sport: [], animal: [], art: [] };
  const html = renderToStaticMarkup(React.createElement(AnnotationFieldsForm, { fields, onChange() {} }));
  assert.ok(!html.includes("<details"));
  for (const field of ["title", "content", "tags", "people", "program", "music", "sport", "animal", "art"]) {
    assert.ok(html.includes(`data-field="${field}"`), field);
  }
  assert.ok(html.includes(">Show</span>") && html.includes(">Song</span>"));
  for (const label of [copy.details, copy.program, copy.music, copy.sport, copy.animal, copy.art]) assert.ok(html.includes(label));
});

test("catalog client validates response and forwards search and page through the proxy", async () => {
  const previousFetch = global.fetch;
  const { annotationApi } = load(path.join("src", "lib", "annotations.ts"), {
    "@/lib/firebase": { auth: { currentUser: { getIdToken: async () => "test-id-token" } } },
  });
  try {
    global.fetch = async (url, options) => {
      const query = new URL(url, "http://localhost").searchParams;
      assert.equal(query.get("q"), "cat & dog");
      assert.equal(query.get("page"), "2");
      assert.equal(options.cache, "no-store");
      return Response.json({
        items: [1793275200, null].map(inserted_at => ({
          id: String(inserted_at), tweet_id: "1942141071560937982",
          fields: { title: "Legacy", content: "", people: [], tags: [], program: "", music: "", animal: "", sport: "" },
          tweet_state: "active", updated_at: null, inserted_at,
        })),
        total: 25, total_pages: 2, page_size: 20, page: 2, has_more: false,
      });
    };
    const catalog = await annotationApi.catalog(2, "cat & dog");
    assert.equal(catalog.total, 25);
    assert.equal(catalog.items[0].inserted_at, 1793275200);
    assert.equal(catalog.items[1].inserted_at, null);
    global.fetch = async () => Response.json({ items: [], total: 25 });
    await assert.rejects(annotationApi.catalog(1), /invalid response/);
    global.fetch = async () => Response.json({ detail: "Admin required" }, { status: 403 });
    await assert.rejects(annotationApi.catalog(1), error => error.status === 403);
  } finally { global.fetch = previousFetch; }
});

test("suggestions client posts the tweet text and validates the response", async () => {
  const previousFetch = global.fetch;
  const { annotationApi } = load(path.join("src", "lib", "annotations.ts"), {
    "@/lib/firebase": { auth: { currentUser: { getIdToken: async () => "test-id-token" } } },
  });
  try {
    const values = { people: ["Kemal Sunal"], tags: ["şaşkın"], program: ["Show"], music: [], animal: [], sport: [] };
    global.fetch = async (url, options) => {
      assert.match(String(url), /\/api\/annotations\/suggestions$/);
      assert.equal(options.method, "POST");
      assert.deepEqual(JSON.parse(options.body), { tweet_id: "123", text: "kedi şaşırıyor" });
      return Response.json({ values, available: true, sources: 4 });
    };
    const result = await annotationApi.suggestions("123", "kedi şaşırıyor");
    assert.deepEqual(result.values.tags, ["şaşkın"]);
    assert.equal(result.sources, 4);
    global.fetch = async () => Response.json({ values: { tags: [] } });
    await assert.rejects(annotationApi.suggestions("123", "kedi"), /invalid response/);
  } finally { global.fetch = previousFetch; }
});

test("chip helpers split pasted lists and merge without case-insensitive duplicates", () => {
  const React = require("react");
  const copy = load(path.join("src", "lib", "annotation-copy.ts")).annotationCopy.en;
  const { splitValues, mergeValues } = load(path.join("src", "components", "annotations", "annotation-fields.tsx"), {
    "lucide-react": { X: () => null },
    "@/components/ui/input": { Input: props => React.createElement("input", props) },
    "@/components/ui/textarea": { Textarea: props => React.createElement("textarea", props) },
    "@/components/ui/label": { Label: ({ children, ...props }) => React.createElement("label", props, children) },
    "@/context/language-provider": { useLanguage: () => ({ t: { annotation: copy } }) },
    "@/lib/annotations": { annotationApi: {} },
  });
  assert.deepEqual(splitValues(" kedi, köpek\nİstanbul ,, "), ["kedi", "köpek", "İstanbul"]);
  assert.deepEqual(mergeValues(["Kedi", "istanbul"], ["kedi", "İSTANBUL", "Köpek"]), ["Kedi", "istanbul", "Köpek"]);
  assert.equal(mergeValues([], Array.from({ length: 40 }, (_, i) => `tag${i}`)).length, 25);
  assert.deepEqual(mergeValues([], ["x".repeat(101), "ok"]), ["ok"]);
});

test("published labels display both legacy scalar and array annotations", () => {
  const { videoLabels } = load(path.join("src", "lib", "video-labels.ts"));
  assert.deepEqual(videoLabels("Kedi"), ["Kedi"]);
  assert.deepEqual(videoLabels(["Futbol", "Basketbol"]), ["Futbol", "Basketbol"]);
  assert.deepEqual(videoLabels("-"), []);
  assert.deepEqual(videoLabels(""), []);
  assert.deepEqual(videoLabels(undefined), []);
});

test("latest-video server client uses has_more and rejects failed or malformed responses", async () => {
  const previousFetch = global.fetch;
  const videoLabels = load(path.join("src", "lib", "video-labels.ts"));
  const backendHeaders = load(path.join("src", "lib", "backend-headers.ts"));
  const overrides = {
    "./video-labels": videoLabels,
    "./backend-headers": backendHeaders,
    "next/headers": {
      cookies: async () => ({ get: () => undefined }),
      headers: async () => new Headers({ "X-Forwarded-For": "203.0.113.7" }),
    },
    react: { cache: fn => fn },
  };
  try {
    const { getLastAddedVideos } = load(path.join("src", "lib", "api-server.ts"), overrides);
    for (const hasMore of [true, false]) {
      global.fetch = async (_url, options) => {
        assert.deepEqual(JSON.parse(options.body), { page: 2, limit: 12 });
        assert.equal(new Headers(options.headers).get("x-forwarded-for"), "203.0.113.7");
        return Response.json({
          videos: [{ tweet_id: "18446744073709551615", title: "Test", url: "https://x.com" }],
          has_more: hasMore,
        });
      };
      const result = await getLastAddedVideos(2, 12);
      assert.equal(result.hasMore, hasMore);
      assert.equal(result.videos[0].tweet_id, "18446744073709551615");
    }
    for (const payload of [{ videos: [], total: 25 }, { videos: [], has_more: "true" }, { has_more: false }]) {
      global.fetch = async () => Response.json(payload);
      await assert.rejects(getLastAddedVideos(), /Latest videos request failed/);
    }
    global.fetch = async () => Response.json({ detail: "Offline" }, { status: 503 });
    await assert.rejects(getLastAddedVideos(), /Latest videos request failed/);
  } finally { global.fetch = previousFetch; }
});

test("trending API transforms curated and fallback responses", async () => {
  const previousFetch = global.fetch;
  global.fetch = async (url) => {
    assert.ok(url.endsWith("/api/trending?limit=36"));
    return Response.json({
      videos: [{ tweet_id: "123", title: "Trending", url: "https://x.com/i/status/123" }],
      source: "curated",
      ends_at: "2026-12-01T00:00:00Z",
    });
  };
  try {
    const { getTrendingVideos } = load(path.join("src", "lib", "api-server.ts"), {
      "./video-labels": load(path.join("src", "lib", "video-labels.ts")),
      "./backend-headers": load(path.join("src", "lib", "backend-headers.ts")),
      "next/headers": {
        cookies: async () => ({ get: () => undefined }),
        headers: async () => new Headers(),
      },
    });
    const result = await getTrendingVideos();
    assert.equal(result.source, "curated");
    assert.equal(result.videos[0].id, "123");
    assert.equal(result.endsAt, "2026-12-01T00:00:00Z");
  } finally {
    global.fetch = previousFetch;
  }
});

test("home videos prioritize trending, deduplicate, and fill from later recent pages", async () => {
  const previousFetch = global.fetch;
  const previousApiBase = process.env.API_BASE_URL;
  process.env.API_BASE_URL = "https://service.example";
  const video = id => ({ tweet_id: String(id), title: `Video ${id}`, url: "https://x.com" });
  let trending = [30, 2, 2, 1];
  let pages = {
    1: { videos: [1, 2, 3, 4, 5, 6, 7, 8, 9, 1, 2, 3], has_more: true },
    2: { videos: Array.from({ length: 27 }, (_, i) => i + 10), has_more: false },
  };
  let requestedPages = [];
  global.fetch = async (url, options) => {
    const endpoint = new URL(url).pathname;
    if (endpoint === "/api/trending") {
      return Response.json({ videos: trending.map(video), source: "curated", ends_at: null });
    }
    assert.equal(endpoint, "/api/new_videos");
    const body = JSON.parse(options.body);
    assert.equal(body.limit, 36);
    requestedPages.push(body.page);
    const response = pages[body.page];
    assert.ok(response);
    return Response.json({ ...response, videos: response.videos.map(video) });
  };
  try {
    const { getHomeVideos } = load(path.join("src", "lib", "api-server.ts"), {
      "./video-labels": load(path.join("src", "lib", "video-labels.ts")),
      "./backend-headers": { backendHeaders: () => ({}) },
      "next/headers": {
        cookies: async () => ({ get: () => undefined }),
        headers: async () => new Headers(),
      },
    });
    const ids = result => result.videos.map(item => item.tweet_id);
    const mixed = await getHomeVideos();
    assert.deepEqual(ids(mixed), [
      "30", "2", "1",
      ...Array.from({ length: 34 }, (_, i) => i + 3).filter(id => id !== 30).map(String),
    ]);
    assert.deepEqual(requestedPages, [1, 2]);
    assert.equal(mixed.trendingFailed, false);
    assert.equal(mixed.latestFailed, false);

    trending = [];
    pages = { 1: { videos: Array.from({ length: 36 }, (_, i) => i + 1), has_more: false } };
    requestedPages = [];
    const recentOnly = await getHomeVideos();
    assert.deepEqual(ids(recentOnly), Array.from({ length: 36 }, (_, i) => String(i + 1)));
    assert.deepEqual(requestedPages, [1]);
    assert.equal(recentOnly.trendingFailed, false);
    assert.equal(recentOnly.latestFailed, false);

    pages = { 1: { videos: [1, 1, 2], has_more: false } };
    const shortCatalog = await getHomeVideos();
    assert.deepEqual(ids(shortCatalog), ["1", "2"]);
    assert.equal(shortCatalog.latestFailed, false);

    trending = Array.from({ length: 40 }, (_, i) => i + 20);
    requestedPages = [];
    const fullTrending = await getHomeVideos();
    assert.deepEqual(ids(fullTrending), Array.from({ length: 36 }, (_, i) => String(i + 20)));
    assert.deepEqual(requestedPages, [1]);
  } finally {
    global.fetch = previousFetch;
    if (previousApiBase === undefined) delete process.env.API_BASE_URL; else process.env.API_BASE_URL = previousApiBase;
  }
});

test("home videos retain available results and expose upstream failures", async () => {
  const previousFetch = global.fetch;
  const previousApiBase = process.env.API_BASE_URL;
  process.env.API_BASE_URL = "https://service.example";
  const video = id => ({ tweet_id: String(id), title: `Video ${id}`, url: "https://x.com" });
  let trendingFails = true;
  let latestFails = false;
  let laterPageFails = false;
  let inconsistentPage = false;
  global.fetch = async (url, options) => {
    const endpoint = new URL(url).pathname;
    if (endpoint === "/api/trending") {
      return trendingFails
        ? Response.json({ detail: "Offline" }, { status: 503 })
        : Response.json({ videos: [video(30)], source: "curated", ends_at: null });
    }
    assert.equal(endpoint, "/api/new_videos");
    if (latestFails) return Response.json({ detail: "Offline" }, { status: 503 });
    if (laterPageFails) {
      return JSON.parse(options.body).page === 1
        ? Response.json({ videos: [video(1)], has_more: true })
        : Response.json({ detail: "Offline" }, { status: 503 });
    }
    return Response.json(inconsistentPage
      ? { videos: [], has_more: true }
      : { videos: Array.from({ length: 12 }, (_, i) => video(i + 1)), has_more: false });
  };
  try {
    const { getHomeVideos } = load(path.join("src", "lib", "api-server.ts"), {
      "./video-labels": load(path.join("src", "lib", "video-labels.ts")),
      "./backend-headers": { backendHeaders: () => ({}) },
      "next/headers": {
        cookies: async () => ({ get: () => undefined }),
        headers: async () => new Headers(),
      },
    });
    const recentOnly = await getHomeVideos();
    assert.equal(recentOnly.videos.length, 12);
    assert.equal(recentOnly.trendingFailed, true);
    assert.equal(recentOnly.latestFailed, false);

    trendingFails = false;
    latestFails = true;
    const trendingOnly = await getHomeVideos();
    assert.deepEqual(trendingOnly.videos.map(item => item.tweet_id), ["30"]);
    assert.equal(trendingOnly.trendingFailed, false);
    assert.equal(trendingOnly.latestFailed, true);

    latestFails = false;
    laterPageFails = true;
    const partialRecent = await getHomeVideos();
    assert.deepEqual(partialRecent.videos.map(item => item.tweet_id), ["30", "1"]);
    assert.equal(partialRecent.latestFailed, true);

    laterPageFails = false;
    inconsistentPage = true;
    const invalidPagination = await getHomeVideos();
    assert.deepEqual(invalidPagination.videos.map(item => item.tweet_id), ["30"]);
    assert.equal(invalidPagination.latestFailed, true);
  } finally {
    global.fetch = previousFetch;
    if (previousApiBase === undefined) delete process.env.API_BASE_URL; else process.env.API_BASE_URL = previousApiBase;
  }
});

test("home pagination stops with an error when the shared request deadline expires", async () => {
  const previousFetch = global.fetch;
  const previousTimeout = AbortSignal.timeout;
  const previousApiBase = process.env.API_BASE_URL;
  process.env.API_BASE_URL = "https://service.example";
  const controller = new AbortController();
  AbortSignal.timeout = () => controller.signal;
  let requestedPages = 0;
  const video = id => ({ tweet_id: String(id), title: `Video ${id}`, url: "https://x.com" });
  global.fetch = async url => {
    if (new URL(url).pathname === "/api/trending") {
      return Response.json({ videos: [video(30)], source: "curated", ends_at: null });
    }
    requestedPages += 1;
    if (requestedPages === 2) controller.abort();
    return Response.json({ videos: [video(1)], has_more: true });
  };
  try {
    const { getHomeVideos } = load(path.join("src", "lib", "api-server.ts"), {
      "./video-labels": load(path.join("src", "lib", "video-labels.ts")),
      "./backend-headers": { backendHeaders: () => ({}) },
      "next/headers": {
        cookies: async () => ({ get: () => undefined }),
        headers: async () => new Headers(),
      },
    });
    const result = await getHomeVideos();
    assert.deepEqual(result.videos.map(item => item.tweet_id), ["30", "1"]);
    assert.equal(result.latestFailed, true);
    assert.equal(requestedPages, 2);
  } finally {
    global.fetch = previousFetch;
    AbortSignal.timeout = previousTimeout;
    if (previousApiBase === undefined) delete process.env.API_BASE_URL; else process.env.API_BASE_URL = previousApiBase;
  }
});

test("recent pagination remains available after a slow trending request fails", async () => {
  const previousFetch = global.fetch;
  const previousTimeout = AbortSignal.timeout;
  const previousApiBase = process.env.API_BASE_URL;
  process.env.API_BASE_URL = "https://service.example";
  const trendingTimeout = new AbortController();
  const firstPageTimeout = new AbortController();
  const paginationTimeout = new AbortController();
  const signals = [trendingTimeout.signal, firstPageTimeout.signal, paginationTimeout.signal];
  AbortSignal.timeout = () => signals.shift();
  const requestedPages = [];
  const video = id => ({ tweet_id: String(id), title: `Video ${id}`, url: "https://x.com" });
  global.fetch = async (url, options) => {
    if (new URL(url).pathname === "/api/trending") {
      await new Promise(resolve => setImmediate(resolve));
      trendingTimeout.abort();
      firstPageTimeout.abort();
      throw new Error("Trending timed out");
    }
    if (options.signal.aborted) throw new Error("Recent request timed out");
    const page = JSON.parse(options.body).page;
    requestedPages.push(page);
    return Response.json(page === 1
      ? { videos: Array.from({ length: 11 }, (_, i) => video(i + 1)), has_more: true }
      : { videos: [video(12)], has_more: false });
  };
  try {
    const { getHomeVideos } = load(path.join("src", "lib", "api-server.ts"), {
      "./video-labels": load(path.join("src", "lib", "video-labels.ts")),
      "./backend-headers": { backendHeaders: () => ({}) },
      "next/headers": {
        cookies: async () => ({ get: () => undefined }),
        headers: async () => new Headers(),
      },
    });
    const result = await getHomeVideos();
    assert.deepEqual(result.videos.map(item => item.tweet_id), Array.from({ length: 12 }, (_, i) => String(i + 1)));
    assert.deepEqual(requestedPages, [1, 2]);
    assert.equal(result.trendingFailed, true);
    assert.equal(result.latestFailed, false);
  } finally {
    global.fetch = previousFetch;
    AbortSignal.timeout = previousTimeout;
    if (previousApiBase === undefined) delete process.env.API_BASE_URL; else process.env.API_BASE_URL = previousApiBase;
  }
});

test("section loaders distinguish backend failures from empty results and log safely", async () => {
  const previousFetch = global.fetch;
  const previousError = console.error;
  const previousApiBase = process.env.API_BASE_URL;
  const errors = [];
  process.env.API_BASE_URL = "https://service.example";
  console.error = message => errors.push(message);
  try {
    const api = load(path.join("src", "lib", "api-server.ts"), {
      "./video-labels": load(path.join("src", "lib", "video-labels.ts")),
      "./backend-headers": load(path.join("src", "lib", "backend-headers.ts")),
      "next/headers": {
        cookies: async () => ({ get: () => undefined }),
        headers: async () => new Headers(),
      },
      react: { cache: fn => fn },
    });
    const loaders = [
      ["/api/get_popular_videos", () => api.getPopularVideos()],
      ["/api/trending", () => api.getTrendingVideos()],
      ["/api/suggestions", () => api.getTags()],
      ["/api/get_video_details", () => api.getVideoDetails("123")],
    ];
    for (const [endpoint, invoke] of loaders) {
      for (const failure of [500, 429, "timeout"]) {
        global.fetch = async (url, options) => {
          assert.equal(new URL(url).pathname, endpoint);
          assert.ok(options.signal, "section requests must have a timeout");
          if (failure === "timeout") throw new DOMException("timed out", "TimeoutError");
          return Response.json({ detail: "unavailable" }, { status: failure });
        };
        const before = errors.length;
        await assert.rejects(invoke());
        assert.equal(errors.length, before + 1);
        const entry = JSON.parse(errors.at(-1));
        assert.equal(entry.endpoint, endpoint);
        assert.equal(entry.status, failure === "timeout" ? null : failure);
        assert.equal(typeof entry.duration_ms, "number");
        assert.match(entry.correlation_id, /^[0-9a-f-]{36}$/i);
        assert.ok(!errors.at(-1).includes("private search text"));
      }
    }

    global.fetch = async () => Response.json({ detail: "unavailable" }, { status: 500 });
    await assert.rejects(api.searchVideos("private search text"));
    assert.ok(!errors.at(-1).includes("private search text"));

    global.fetch = async url => {
      switch (new URL(url).pathname) {
        case "/api/get_popular_videos": return Response.json({ videos: [] });
        case "/api/trending": return Response.json({ videos: [], source: "popular", ends_at: null });
        case "/api/suggestions": return Response.json({ people: [], tags: [], program: [], music: [], animal: [], sport: [] });
        case "/api/get_video_details": return Response.json({ tweet_id: "123", title: "Test", url: "https://x.com" });
        default: throw new Error("Unexpected endpoint");
      }
    };
    assert.deepEqual(await api.getPopularVideos(), []);
    assert.deepEqual((await api.getTrendingVideos()).videos, []);
    assert.deepEqual(await api.getTags(), []);
    const details = await api.getVideoDetails("123");
    assert.equal(details.description, undefined);
    assert.equal(details.duration, undefined);
    assert.equal(details.author, undefined);
  } finally {
    global.fetch = previousFetch;
    console.error = previousError;
    if (previousApiBase === undefined) delete process.env.API_BASE_URL;
    else process.env.API_BASE_URL = previousApiBase;
  }
});

test("the home section shows retryable errors with available videos and no empty trending notice", () => {
  const React = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");
  const language = {
    errors: { requestFailed: "İçerik yüklenemedi.", trendingFailed: "Yükselen videolar yüklenemedi.", retry: "Tekrar dene" },
  };
  const useLanguage = () => ({ t: language });
  const { SectionError } = load(path.join("src", "components", "section-error.tsx"), {
    "@/context/language-provider": { useLanguage },
    "@/components/ui/button": { Button: ({ children }) => React.createElement("button", null, children) },
  });
  const { TrendingSection } = load(path.join("src", "app", "(app)", "_components", "trending-section.tsx"), {
    "@/app/actions": { getHomeVideosAction: async () => ({ videos: [], trendingFailed: false, latestFailed: false }) },
    "@/components/section-error": { SectionError },
    "@/components/video-grid": {
      EmptyVideoState: () => React.createElement("p", null, "No videos"),
      VideoGrid: ({ videos }) => React.createElement("div", { "data-count": videos.length }),
    },
    "@/context/language-provider": { useLanguage },
  });
  const failure = renderToStaticMarkup(React.createElement(TrendingSection, {
    page: 1, initialState: { videos: [{ id: "1" }], trendingFailed: true, latestFailed: false },
  }));
  assert.match(failure, /role="alert"/);
  assert.match(failure, /Yükselen videolar yüklenemedi/);
  assert.match(failure, /Tekrar dene/);
  assert.match(failure, /data-count="1"/);
  const empty = renderToStaticMarkup(React.createElement(TrendingSection, {
    page: 1, initialState: { videos: [], trendingFailed: false, latestFailed: false },
  }));
  assert.match(empty, /No videos/);
  assert.doesNotMatch(empty, /Henüz yükselen video yok/);
  assert.doesNotMatch(empty, /role="alert"/);
});

test("random videos stay uncached without conflicting revalidation", async () => {
  const previousFetch = global.fetch;
  const calls = [];
  const { getRandomVideo } = load(path.join("src", "lib", "api-server.ts"), {
    "./video-labels": load(path.join("src", "lib", "video-labels.ts")),
    "./backend-headers": load(path.join("src", "lib", "backend-headers.ts")),
    "next/headers": {
      cookies: async () => ({ get: () => undefined }),
      headers: async () => new Headers(),
    },
    react: { cache: fn => fn },
  });
  global.fetch = async (url, options) => {
    calls.push({ url, options });
    return Response.json({ tweet_id: String(calls.length), title: "Test", url: "https://x.com" });
  };
  try {
    assert.equal((await getRandomVideo()).tweet_id, "1");
    assert.equal((await getRandomVideo()).tweet_id, "2");
    assert.equal(calls.length, 2);
    for (const { url, options } of calls) {
      assert.ok(url.endsWith("/api/get_random_reaction"));
      assert.equal(options.cache, "no-store");
      assert.equal(options.next, undefined);
    }
  } finally { global.fetch = previousFetch; }
});

test("download proxy preserves visitor forwarding through the server client", async () => {
  const { NextRequest } = require("next/server");
  const forwarding = load(path.join("src", "lib", "backend-headers.ts"));
  const previousFetch = global.fetch;
  const previousApiBase = process.env.API_BASE_URL;
  const calls = [];
  process.env.API_BASE_URL = "https://service.example";
  global.fetch = async (url, options) => {
    calls.push({ url, options });
    if (url === "https://service.example/api/get_download_link") {
      return Response.json({ download_link: "https://cdn.example/video.mp4" });
    }
    if (url === "https://cdn.example/video.mp4") {
      return new Response("synthetic video", { headers: { "Content-Type": "video/mp4" } });
    }
    throw new Error(`Unexpected request: ${url}`);
  };
  try {
    const server = load(path.join("src", "lib", "api-server.ts"), {
      "./video-labels": { videoLabels: () => [] },
      "./backend-headers": forwarding,
      "next/headers": {
        headers: async () => new Headers({ "X-Forwarded-For": "198.51.100.1, 203.0.113.7", "x-tepki-session": "analytics-only" }),
      },
    });
    const { GET } = load(path.join("src", "app", "api", "download", "route.ts"), {
      "@/lib/api-server": server,
    });
    const response = await GET(new NextRequest("http://localhost/api/download?id=123&title=Fixture"));
    assert.equal(response.status, 200);
    assert.equal(await response.text(), "synthetic video");
    const headers = new Headers(calls[0].options.headers);
    assert.equal(headers.get("X-Forwarded-For"), "198.51.100.1, 203.0.113.7");
    assert.equal(headers.get("X-Session-Id"), "analytics-only");
    assert.deepEqual(forwarding.backendHeaders(new Headers()), { "Content-Type": "application/json" });
    assert.equal(forwarding.backendHeaders(new Headers({ "X-Real-IP": "made-up" }))["X-Forwarded-For"], undefined);
  } finally {
    global.fetch = previousFetch;
    if (previousApiBase === undefined) delete process.env.API_BASE_URL;
    else process.env.API_BASE_URL = previousApiBase;
  }
});

test("visitor identity signs the ingress hop rather than a caller-selected address", () => {
  const { createHmac } = require("node:crypto");
  const forwarding = load(path.join("src", "lib", "backend-headers.ts"));
  const previousSecret = process.env.BACKEND_VISITOR_SECRET;
  const previousHops = process.env.BACKEND_TRUSTED_PROXY_HOPS;
  const secret = "offline-test-visitor-secret-32-chars";
  try {
    process.env.BACKEND_VISITOR_SECRET = secret;
    process.env.BACKEND_TRUSTED_PROXY_HOPS = "1";
    const headers = forwarding.backendHeaders(new Headers({
      "X-Forwarded-For": "1.1.1.1, 203.0.113.7",
      "X-Tepki-Visitor-IP": "1.1.1.1",
      "X-Tepki-Visitor-Signature": "forged",
    }));
    assert.equal(headers["X-Tepki-Visitor-IP"], "203.0.113.7");
    assert.equal(headers["X-Tepki-Visitor-Signature"], createHmac("sha256", secret)
      .update(`v1\n203.0.113.7\n${headers["X-Tepki-Visitor-Timestamp"]}`).digest("hex"));
    process.env.BACKEND_TRUSTED_PROXY_HOPS = "0";
    assert.throws(() => forwarding.backendHeaders(new Headers()), /trusted proxy hops/);
    process.env.BACKEND_TRUSTED_PROXY_HOPS = "1";
    assert.equal(forwarding.backendHeaders(new Headers({ "X-Forwarded-For": "invalid" }))["X-Tepki-Visitor-IP"], undefined);
  } finally {
    if (previousSecret === undefined) delete process.env.BACKEND_VISITOR_SECRET;
    else process.env.BACKEND_VISITOR_SECRET = previousSecret;
    if (previousHops === undefined) delete process.env.BACKEND_TRUSTED_PROXY_HOPS;
    else process.env.BACKEND_TRUSTED_PROXY_HOPS = previousHops;
  }
});

test("download proxy sends the upstream stream before it completes", async () => {
  const previousFetch = global.fetch;
  let upstream;
  let closed = false;
  const body = new ReadableStream({
    start(controller) { upstream = controller; },
  });
  global.fetch = async () => new Response(body, {
    headers: { "Content-Type": "video/mp4", "Content-Length": "5" },
  });
  try {
    const { GET } = load(path.join("src", "app", "api", "download", "route.ts"), {
      "@/lib/api-server": { getDownloadLink: async () => "https://cdn.example/video.mp4" },
    });
    const response = await Promise.race([
      GET({ url: "http://localhost/api/download?id=123&title=G%C3%BCzel" }),
      new Promise(resolve => setTimeout(() => resolve(null), 300)),
    ]);
    assert.ok(response, "the route must return without buffering the entire video");
    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-disposition"), /filename\*=UTF-8''G%C3%BCzel.mp4/);
    assert.equal(response.headers.get("content-length"), "5");
    upstream.enqueue(new TextEncoder().encode("video"));
    upstream.close();
    closed = true;
    assert.equal(await response.text(), "video");

    global.fetch = async () => new Response("video", {
      headers: { "Content-Encoding": "gzip", "Content-Length": "25" },
    });
    const encoded = await GET({ url: "http://localhost/api/download?id=123" });
    assert.equal(encoded.headers.get("content-length"), null);
    assert.equal(await encoded.text(), "video");
  } finally {
    if (!closed) upstream.close();
    global.fetch = previousFetch;
  }
});
