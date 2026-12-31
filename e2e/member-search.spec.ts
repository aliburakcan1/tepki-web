import { expect, test } from "./fixtures/offline";

test.skip(process.env.E2E_CONTROLLED_CATALOG !== "1" || process.env.MEMBER_SEARCH_RERANK_ENABLED !== "true",
    "Requires the synthetic catalog and member search flag");

test("guests keep standard search and carry their query through signup and login", async ({ page, request }) => {
    let rerankCalls = 0;
    await page.route("**/api/search/member", route => { rerankCalls++; return route.abort(); });
    await page.goto("/?query=fixture");
    await expect(page.getByRole("link", { name: "Fixture video 25", exact: true })).toBeVisible();
    const join = page.locator("main").getByRole("link", { name: "Üye ol", exact: true });
    const returnQuery = (href: string) => {
        const url = new URL(href, page.url());
        const next = new URL(url.searchParams.get("next") ?? "/", url.origin);
        return { path: url.pathname, next: next.pathname, query: next.searchParams.get("query") };
    };
    await expect.poll(async () => returnQuery(await join.getAttribute("href") ?? "/")).toEqual({
        path: "/signup", next: "/", query: "fixture",
    });
    await join.click();
    const login = page.getByRole("link", { name: "Giriş yap", exact: true });
    await expect.poll(async () => returnQuery(await login.getAttribute("href") ?? "/")).toEqual({
        path: "/login", next: "/", query: "fixture",
    });
    expect(rerankCalls).toBe(0);
    const unauthenticated = await request.post("/api/search/member", { data: { query: "fixture" } });
    expect(unauthenticated.status()).toBe(401);
    expect(unauthenticated.headers()["cache-control"]).toBe("private, no-store");
});

test("a regular member automatically gets ranked pages and standard fallback", async ({ page }) => {
    const uid = "controlled-search-member";
    const email = "member@example.test";
    const project = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? "ci-project";
    const now = Math.floor(Date.now() / 1000);
    const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
    const token = `${encode({ alg: "RS256", typ: "JWT" })}.${encode({
        iss: `https://securetoken.google.com/${project}`, aud: project, sub: uid, user_id: uid,
        iat: now, exp: now + 3600, auth_time: now, email, firebase: { sign_in_provider: "password" },
    })}.synthetic-signature`;
    await page.route("https://identitytoolkit.googleapis.com/**", route => {
        const user = { localId: uid, email, displayName: "Search Member", emailVerified: true,
            providerUserInfo: [{ providerId: "password", email }] };
        return route.fulfill({ json: route.request().url().includes("accounts:lookup") ? { users: [user] } :
            { ...user, idToken: token, refreshToken: "synthetic-token", expiresIn: "3600" } });
    });

    const snapshot = "0123456789abcdef".repeat(2);
    const rankingRequests: { query: string; page: number; snapshot: string | null }[] = [];
    let releaseRanking = () => {};
    const rankingHeld = new Promise<void>(resolve => { releaseRanking = resolve; });
    await page.route("**/api/search/member", async route => {
        expect(route.request().headers().authorization).toBe(`Bearer ${token}`);
        const body = route.request().postDataJSON();
        rankingRequests.push({ query: body.query, page: body.page, snapshot: body.snapshot });
        if (rankingRequests.length === 1) await rankingHeld;
        if (body.query === "unavailable") return route.fulfill({ json: { status: "standard" } });
        const tweetId = String(1900 + body.page);
        return route.fulfill({ json: {
            status: "applied", snapshot, has_more: body.page === 1,
            videos: [{ tweet_id: tweetId, title: `Ranked fixture ${body.page}`,
                url: `https://x.com/i/status/${tweetId}`, people: [], program: [], sport: [] }],
        } });
    });
    await page.goto(`/login?next=${encodeURIComponent("/?query=fixture")}`);
    await page.locator('input[name="email"]').fill(email);
    await page.locator('input[name="password"]').fill("synthetic-password");
    await page.locator('button[type="submit"]').click();
    await expect(page.getByText("Gelişmiş sıralama açık.")).toBeVisible();
    // Standard results stay on screen while the first ranked page is still loading.
    await expect.poll(() => rankingRequests.length).toBe(1);
    await expect(page.getByRole("link", { name: "Fixture video 25", exact: true })).toBeVisible();
    await expect(page.getByText("Gelişmiş sıralama çalışıyor…")).toBeVisible();
    releaseRanking();
    await expect(page.getByText("Gelişmiş sıralama uygulandı.")).toBeVisible();
    await expect(page.getByRole("link", { name: "Ranked fixture 1", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Sonraki", exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`rank=${snapshot}`));
    await expect(page.getByRole("link", { name: "Ranked fixture 2", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Ranked fixture 1", exact: true })).toHaveCount(0);
    expect(rankingRequests).toEqual([
        { query: "fixture", page: 1, snapshot: null },
        { query: "fixture", page: 2, snapshot },
    ]);

    const search = page.getByRole("searchbox", { name: "Video ara" });
    await search.fill("unavailable");
    await search.press("Enter");
    await expect(page.getByText("Şu anda standart sıralama gösteriliyor.")).toBeVisible();
    await expect(page.getByRole("link", { name: "Fixture video 25", exact: true })).toBeVisible();
    expect(new URL(page.url()).searchParams.has("rank")).toBe(false);
    await page.goto("/?query=fixture&sort=newest");
    await expect(page.locator('a[href^="/video/"]')).toHaveCount(12);
    expect(rankingRequests).toHaveLength(3);
});
