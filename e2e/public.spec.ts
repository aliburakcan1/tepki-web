import { blockExternalRequests, expect, test, type Page } from './fixtures/offline';

const videoLinks = 'a[href^="/video/"]';

// Auth forms enable submit only after hydration; filling earlier gets wiped by hydration
async function gotoHydrated(page: Page, url: string) {
  await page.goto(url);
  await expect(page.locator('form button[type="submit"]')).toBeEnabled();
}

test.describe('public pages', () => {
  test.beforeEach(async ({ page }) => {
    if (process.env.E2E_CONTROLLED_CATALOG !== '1') return;
    await page.route(/https:\/\/(?:platform|syndication)\.twitter\.com\//, route => route.abort());
    await page.route('https://identitytoolkit.googleapis.com/**', route => route.fulfill({
      status: 400,
      json: { error: { code: 400, message: 'INVALID_LOGIN_CREDENTIALS' } },
    }));
    await page.route('https://firestore.googleapis.com/**', route => route.abort());
  });

  test('offline mode blocks external browser requests', async ({ context }) => {
    test.skip(process.env.E2E_OFFLINE !== '1', 'Requires the offline browser guard');
    const page = await context.newPage();
    await expect(page.goto('https://network-blocked.invalid/')).rejects.toThrow(/ERR_BLOCKED_BY_CLIENT/);
  });

  test('removed legacy API routes return 404', async ({ request }) => {
    const routes = [
      '/api', '/api/_', '/api/videos', '/api/popular_videos', '/api/new_videos',
      '/api/similar_videos', '/api/suggestions', '/api/video_details', '/api/download_link',
    ];
    for (const route of routes) {
      expect((await request.post(route)).status(), route).toBe(404);
    }
    expect((await request.get('/api/random_video')).status()).toBe(404);
  });

  test('click logging remains available', async ({ request }) => {
    test.skip(process.env.E2E_CONTROLLED_CATALOG !== '1', 'Requires the synthetic catalog');
    const response = await request.post('/api/log/click', {
      data: { event_type: 'page_view', session_id: 'fixture-session', page: '/' },
    });
    expect(response.status()).toBe(200);
    expect(await response.json()).toMatchObject({ success: true, status: 'logged' });
  });

  test('home page exposes its primary heading, labeled search, and language', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1, name: /Tepki/ })).toBeVisible();
    await expect(page.getByRole('searchbox', { name: /Video ara|Search videos/ })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'tr');
    await expect(page.getByText('Bir içerik evreni keşfedin 🪐', { exact: false })).not.toContainText('🪐.');

    await page.getByRole('button', { name: /Dil: Türkçe|Language: Türkçe/ }).click();
    await page.getByRole('menuitem', { name: /English/ }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.getByText('Discover a universe of content 🪐', { exact: false })).not.toContainText('🪐.');
  });

  test('anonymous visitor ID persists for a year and the session slides on each visit', async ({ page, context }) => {
    test.skip(process.env.E2E_CONTROLLED_CATALOG !== '1', 'Requires the synthetic catalog');
    const cookie = async (name: string) => (await context.cookies()).find(item => item.name === name);
    const now = Date.now() / 1000;

    const response = await page.goto('/privacy');
    // A shared cache must never store a response that carries one visitor's ids.
    expect(response!.headers()['cache-control']).toContain('private');
    const visitor = await cookie('tepki_vid');
    const session = await cookie('tepki_sid');
    expect(visitor?.httpOnly).toBe(true);
    expect(visitor!.expires).toBeGreaterThan(now + 364 * 24 * 60 * 60);
    expect(session!.expires).toBeLessThan(now + 31 * 60);

    await page.waitForTimeout(1_100);
    await page.reload();
    expect((await cookie('tepki_vid'))!.value).toBe(visitor!.value);
    const renewed = await cookie('tepki_sid');
    expect(renewed!.value).toBe(session!.value);
    expect(renewed!.expires).toBeGreaterThan(session!.expires);
  });

  test('the legacy anonymous cookie becomes the visitor ID and is removed', async ({ page, context, baseURL }) => {
    const legacy = '00000000-0000-4000-8000-000000000005';
    await context.addCookies([{ name: 'tepki_user_id', value: legacy, url: baseURL! }]);
    await page.goto('/privacy');
    const cookies = await context.cookies();
    expect(cookies.find(item => item.name === 'tepki_vid')?.value).toBe(legacy);
    expect(cookies.some(item => item.name === 'tepki_user_id')).toBe(false);
  });

  test('home navigation stays inside the viewport and tag text is compact', async ({ page }) => {
    test.skip(process.env.E2E_CONTROLLED_CATALOG !== '1', 'Requires the synthetic catalog');
    for (const width of [320, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/');
      const nav = page.getByRole('navigation', { name: /Ana gezinme|Primary navigation/ }).filter({ visible: true });
      const bounds = await nav.boundingBox();
      expect(bounds).not.toBeNull();
      expect(bounds!.x).toBeGreaterThan(0);
      expect(bounds!.x + bounds!.width).toBeLessThan(width);
      const account = page.getByRole('navigation', { name: /Hesap gezinme|Account navigation/ });
      await expect(account).toBeVisible();
      const accountBounds = await account.boundingBox();
      expect(accountBounds!.x).toBeGreaterThanOrEqual(bounds!.x + bounds!.width);
      expect(accountBounds!.x + accountBounds!.width).toBeLessThanOrEqual(width);
      const tag = page.getByRole('button', { name: /#fixture/ });
      await expect(tag).toBeVisible();
      const fontSize = await tag.evaluate(element => parseFloat(getComputedStyle(element).fontSize));
      expect(fontSize).toBeLessThanOrEqual(24);
    }
  });

  test('the scrolling tag cloud duplicate remains clickable', async ({ page }) => {
    test.skip(process.env.E2E_CONTROLLED_CATALOG !== '1', 'Requires the synthetic catalog');
    await page.goto('/');
    const track = page.locator('#tag-cloud-track');
    const duplicate = track.locator('.tag-cloud-duplicates button').first();
    await expect(duplicate).toBeAttached();
    await track.evaluate(element => {
      const copy = element.querySelector<HTMLElement>('.tag-cloud-duplicates')!;
      element.style.animation = 'none';
      element.style.transform = `translateX(-${copy.offsetLeft}px)`;
    });
    await duplicate.click();
    await expect(page).toHaveURL(/query=fixture/);
  });

  test('footer displays the localized public video count', async ({ page }) => {
    test.skip(process.env.E2E_CONTROLLED_CATALOG !== '1', 'Requires the synthetic catalog');
    await page.goto('/');
    await expect(page.locator('footer')).toContainText('12.345 etiketli kayıt');
    await page.getByRole('button', { name: /Dil: Türkçe|Language: Türkçe/ }).click();
    await page.getByRole('menuitem', { name: /English/ }).click();
    await expect(page.locator('footer')).toContainText('12,345 annotations');
  });

  test('saved English hydrates the privacy page and streamed footer without hydration errors', async ({ page }) => {
    test.skip(process.env.E2E_CONTROLLED_CATALOG !== '1', 'Requires the synthetic catalog');
    const hydrationErrors: string[] = [];
    page.on('pageerror', error => {
      if (/hydration failed|react error #418/i.test(error.message)) hydrationErrors.push(error.message);
    });
    await page.addInitScript(() => localStorage.setItem('language', 'en'));
    await page.setExtraHTTPHeaders({ 'Cache-Control': 'no-cache' });

    await page.goto('/privacy', { waitUntil: 'networkidle' });
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.getByRole('heading', { level: 1, name: 'Privacy and cookie notice' })).toBeVisible();
    await expect(page.locator('footer')).toContainText('12,345 annotations');
    expect(hydrationErrors).toEqual([]);
  });

  test('language changes synchronize the privacy page and footer between tabs', async ({ page, context }) => {
    test.skip(process.env.E2E_CONTROLLED_CATALOG !== '1', 'Requires the synthetic catalog');
    const otherPage = await context.newPage();
    await page.goto('/privacy');
    await otherPage.goto('/privacy');

    await page.getByRole('button', { name: /Dil: Türkçe|Language: Türkçe/ }).click();
    await page.getByRole('menuitem', { name: /English/ }).click();
    await expect(otherPage.getByRole('heading', { level: 1, name: 'Privacy and cookie notice' })).toBeVisible();
    await expect(otherPage.locator('footer')).toContainText('12,345 annotations');

    await otherPage.getByRole('button', { name: /Language: English/ }).click();
    await otherPage.getByRole('menuitem', { name: /Türkçe/ }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Gizlilik ve çerez bildirimi' })).toBeVisible();
    await expect(page.locator('footer')).toContainText('12.345 etiketli kayıt');
  });

  test('privacy notice is linked from public and authentication footers', async ({ page }) => {
    test.skip(process.env.E2E_CONTROLLED_CATALOG !== '1', 'Requires the synthetic catalog');
    for (const path of ['/', '/popular', '/last-added', '/random', '/video/fixture-video-25', '/login', '/signup']) {
      await page.goto(path);
      await expect(page.locator('footer').getByRole('link', { name: 'Gizlilik ve çerezler' })).toHaveAttribute('href', '/privacy');
    }

    await page.locator('footer').getByRole('link', { name: 'Gizlilik ve çerezler' }).click();
    await expect(page).toHaveURL(/\/privacy$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Gizlilik ve çerez bildirimi' })).toBeVisible();
    const notice = page.locator('article');
    await expect(notice).toContainText('tepki_user_id');
    await expect(notice).toContainText('30 dakika');
    await expect(notice).toContainText('365 gün');
    await expect(notice).toContainText('Arama metni ham olarak gönderilir');
    await expect(notice).toContainText('IP adresi');
    await expect(notice).toContainText('kesin saklama süresi henüz doğrulanmamıştır');
    await expect(notice.getByRole('link', { name: 'tepkiapp@gmail.com' })).toHaveAttribute('href', 'mailto:tepkiapp@gmail.com');

    await page.getByRole('button', { name: /Dil: Türkçe|Language: Türkçe/ }).click();
    await page.getByRole('menuitem', { name: /English/ }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Privacy and cookie notice' })).toBeVisible();
    await expect(notice).toContainText('Search text is sent in raw form');
    await expect(notice).toContainText('IP address');
    await expect(notice).toContainText('event and service logs has not yet been verified');
    for (const provider of ['Firebase', 'New Relic', 'X']) await expect(notice).toContainText(provider);
    for (const path of ['/login', '/signup']) {
      await page.goto(path);
      await expect(page.locator('footer').getByRole('link', { name: 'Privacy and cookies' })).toHaveAttribute('href', '/privacy');
    }
    await page.locator('footer').getByRole('link', { name: 'Privacy and cookies' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Privacy and cookie notice' })).toBeVisible();
  });

  test('authentication footer does not crowd the form on short screens', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    for (const path of ['/login', '/signup']) {
      await page.goto(path);
      const logo = await page.locator('a[href="/"]').first().boundingBox();
      const card = await page.locator('.max-w-sm').first().boundingBox();
      expect(logo).not.toBeNull();
      expect(card).not.toBeNull();
      expect(logo!.y + logo!.height, path).toBeLessThanOrEqual(card!.y);
      await expect(page.locator('footer').getByRole('link', { name: 'Gizlilik ve çerezler' })).toBeVisible();
    }
  });

  test('privacy and contact links meet contrast requirements in both themes', async ({ page }) => {
    await page.goto('/privacy');
    const luminance = (color: string) => {
      const channels = color.match(/[\d.]+/g)?.slice(0, 3).map(Number);
      if (!channels || channels.length !== 3) throw new Error(`Unexpected color: ${color}`);
      const linear = channels.map(channel => {
        const value = channel / 255;
        return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
    };
    for (const dark of [false, true]) {
      await page.evaluate(value => document.documentElement.classList.toggle('dark', value), dark);
      for (const selector of ['footer a[href="/privacy"]', 'article a[href^="mailto:"]']) {
        const colors = await page.locator(selector).evaluate(element => ({
          foreground: getComputedStyle(element).color,
          background: getComputedStyle(document.body).backgroundColor,
        }));
        const values = [luminance(colors.foreground), luminance(colors.background)].sort((a, b) => b - a);
        expect((values[0] + 0.05) / (values[1] + 0.05), `${selector}, ${dark ? 'dark' : 'light'}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  test('robots metadata route advertises the sitemap and protects app-only paths', async ({ request }) => {
    const response = await request.get('/robots.txt');
    expect(response.ok()).toBeTruthy();
    const body = await response.text();
    expect(body).toContain('Sitemap: https://tepki.social/sitemap.xml');
    expect(body).toContain('Disallow: /api/');

    const sitemapResponse = await request.get('/sitemap.xml');
    expect(sitemapResponse.ok()).toBeTruthy();
    expect(sitemapResponse.headers()['content-type']).toContain('application/xml');
    const sitemapIndex = await sitemapResponse.text();
    expect(sitemapIndex).toContain('<sitemapindex');
    expect(sitemapIndex).toContain('https://tepki.social/sitemaps/0');
    expect(sitemapIndex).not.toContain('https://tepki.social/sitemaps/1');

    const videoSitemapResponse = await request.get('/sitemaps/0');
    expect(videoSitemapResponse.ok()).toBeTruthy();
    const videoSitemap = await videoSitemapResponse.text();
    expect(videoSitemap).toContain('/video/fixture-video-1');
    expect(videoSitemap).toContain('https://tepki.social/privacy');
    expect((await request.get('/sitemaps/1')).status()).toBe(404);
  });

  test('public discovery pages expose canonical and localized metadata', async ({ page }) => {
    for (const [path, title] of [
      ['/popular', 'Popüler tepki videoları'],
      ['/last-added', 'Son eklenen tepki videoları'],
    ]) {
      await page.goto(path);
      await expect(page).toHaveTitle(`${title} | Tepki`);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `https://tepki.social${path}`);
      await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', title);
    }

    await page.goto('/random');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, follow');
  });

  test('random video card fits the X preview without desktop or mobile side gutters', async ({ page }) => {
    test.skip(process.env.E2E_CONTROLLED_CATALOG !== '1', 'Requires the synthetic catalog');
    await page.route('https://platform.twitter.com/widgets.js', route => route.fulfill({
      contentType: 'application/javascript',
      body: `window.twttr = { widgets: {
        createTweet: () => { throw new Error('Full tweets are not allowed'); },
        load: element => {
          const quote = element.querySelector('blockquote.twitter-tweet');
          const tweet = document.createElement('div');
          tweet.className = 'twitter-tweet twitter-tweet-rendered';
          tweet.style.cssText = 'display:flex;width:100%;margin:10px 0';
          tweet.style.maxWidth = quote.dataset.mediaMaxWidth + 'px';
          const frame = document.createElement('iframe');
          frame.title = 'Controlled X preview';
          frame.style.cssText = 'display:block;width:100%;height:320px;border:0';
          tweet.appendChild(frame);
          element.replaceChildren(tweet);
        }
      } };`,
    }));
    for (const width of [1280, 390]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto('/random');
      const embed = page.locator('[data-x-embed]');
      await expect(embed.locator('iframe')).toBeVisible();
      await expect(async () => {
        const gutters = await embed.evaluate(container => {
          const frame = container.querySelector('iframe')!;
          const outer = container.getBoundingClientRect();
          const cardContent = container.parentElement!.getBoundingClientRect();
          const inner = frame.getBoundingClientRect();
          return {
            left: inner.left - outer.left,
            right: outer.right - inner.right,
            cardWidthDifference: cardContent.width - inner.width,
          };
        });
        expect(Math.abs(gutters.left)).toBeLessThanOrEqual(1);
        expect(Math.abs(gutters.right)).toBeLessThanOrEqual(1);
        expect(Math.abs(gutters.cardWidthDifference)).toBeLessThanOrEqual(2);
      }).toPass();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
  });

  test('random discovery avoids repeats after another click and reload', async ({ page }) => {
    test.skip(process.env.E2E_CONTROLLED_CATALOG !== '1', 'Requires the synthetic catalog');
    await page.goto('/random');
    const link = page.locator(videoLinks).first();
    await expect(link).toBeVisible();
    const first = await link.getAttribute('href');
    await page.getByRole('button', { name: /Bir tane daha|Get Another|Başka/i }).click();
    await expect(link).not.toHaveAttribute('href', first!);
    const second = await link.getAttribute('href');
    await page.reload();
    await expect(link).toBeVisible();
    await expect(link).not.toHaveAttribute('href', first!);
    await expect(link).not.toHaveAttribute('href', second!);
    expect(await page.evaluate(() => JSON.parse(sessionStorage.getItem('tepki_random_seen') || '[]').length)).toBe(3);
  });

  test('random history stays bounded to the last 50 shown IDs', async ({ page }) => {
    test.skip(process.env.E2E_CONTROLLED_CATALOG !== '1', 'Requires the synthetic catalog');
    test.setTimeout(180_000);
    await page.goto('/random');
    const link = page.locator(videoLinks).first();
    await expect(link).toBeVisible();
    const shown = [await link.getAttribute('href')];
    for (let i = 0; i < 54; i++) {
      const previous = await link.getAttribute('href');
      await page.getByRole('button', { name: /Başka Bir Tane Getir|Get Another One/i }).click();
      await expect(link).toBeVisible();
      await expect(link).not.toHaveAttribute('href', previous!);
      const current = await link.getAttribute('href');
      expect(shown.slice(-50)).not.toContain(current);
      shown.push(current);
    }
    const history: string[] = await page.evaluate(() => JSON.parse(sessionStorage.getItem('tepki_random_seen') || '[]'));
    expect(history).toHaveLength(50);
    expect(new Set(history).size).toBe(50);
    expect(history[0]).not.toBe('1900000000000000025');
  });

  test('random discovery shows failed requests and recovers on retry', async ({ page }) => {
    test.skip(process.env.E2E_CONTROLLED_CATALOG !== '1', 'Requires the synthetic catalog');
    let fail = true;
    await page.route('**/random', route => {
      if (fail && route.request().method() === 'POST' && route.request().headers()['next-action']) {
        fail = false;
        return route.fulfill({ status: 500, contentType: 'text/plain', body: 'Controlled failure' });
      }
      return route.fallback();
    });
    await page.goto('/random');
    const failure = page.locator('section').getByRole('alert');
    await expect(failure).toContainText(/yüklenemedi|Could not load/);
    await page.getByRole('button', { name: /Başka Bir Tane Getir|Get Another One/i }).click();
    await expect(page.locator(videoLinks).first()).toBeVisible();
    await expect(failure).toHaveCount(0);
    if (process.env.E2E_OFFLINE === '1') {
      await expect(page.goto('https://network-blocked.invalid/random')).rejects.toThrow(/ERR_BLOCKED_BY_CLIENT/);
    }
  });

  test('home fills thirty-six unique videos with trending first', async ({ page }) => {
    test.skip(process.env.E2E_CONTROLLED_CATALOG !== '1', 'Requires the synthetic catalog');
    await page.goto('/');
    const trending = page.locator('section[aria-labelledby="trending-heading"]');
    await expect(trending).toBeVisible();
    await expect(trending.getByRole('heading', { name: 'Yükselenler' })).toBeVisible();
    await expect(page.locator(videoLinks)).toHaveCount(36);
    const links = await page.locator(videoLinks).evaluateAll(items => items.map(link => link.getAttribute('href')));
    expect(links.slice(0, 3)).toEqual([
      '/video/fixture-video-11', '/video/fixture-video-25', '/video/fixture-video-24',
    ]);
    expect(links).toHaveLength(36);
    expect(new Set(links).size).toBe(36);
    await expect(page.getByText('Henüz yükselen video yok.')).toHaveCount(0);
  });

  test('home keeps trending videos visible when recent videos fail and retries', async ({ page, context, request, baseURL }, info) => {
    test.skip(process.env.E2E_CONTROLLED_CATALOG !== '1', 'Requires the synthetic catalog');
    const session = `home-retry-${info.project.name}`;
    const fixture = `http://127.0.0.1:${process.env.E2E_CATALOG_PORT || '8127'}`;
    await context.addCookies([{ name: 'tepki_sid', value: session, url: baseURL! }]);
    expect((await request.post(`${fixture}/__fixture__/fail-next`, {
      data: { session, endpoint: '/api/new_videos', status: 503 },
    })).ok()).toBe(true);

    await page.goto('/');
    const trending = page.locator('section[aria-labelledby="trending-heading"]');
    await expect(trending.locator(videoLinks)).toHaveCount(3);
    const alert = trending.getByRole('alert');
    await expect(alert).toContainText('İçerik yüklenemedi.');
    await alert.getByRole('button', { name: 'Tekrar dene' }).click();
    await expect(trending.locator(videoLinks)).toHaveCount(36);
    await expect(alert).toHaveCount(0);
  });

  test('seen videos and language changes are recorded', async ({ page }) => {
    test.skip(process.env.E2E_CONTROLLED_CATALOG !== '1', 'Requires the synthetic catalog');
    const events: Array<{ action: string; props?: Record<string, unknown> }> = [];
    // Beacon bodies are not readable from route handlers; exercise the fetch fallback.
    await page.addInitScript(() => { navigator.sendBeacon = () => false; });
    await page.route('**/api/log/event', route => {
      events.push(route.request().postDataJSON());
      return route.fulfill({ status: 204 });
    });
    await page.goto('/?query=fixture');
    // Cards count only once half of them is on screen.
    // The card can be replaced while it streams in, so retry until the scroll lands.
    await expect(() => page.getByRole('link', { name: 'Fixture video 25', exact: true }).scrollIntoViewIfNeeded()).toPass();
    await expect.poll(() => events.find(event => event.action === 'impression')?.props?.tweet_ids).toMatch(/^\d+(,\d+)*$/);
    const shown = events.filter(event => event.action === 'impression').flatMap(event => String(event.props!.tweet_ids).split(','));
    expect(new Set(shown).size).toBe(shown.length);

    await page.getByRole('button', { name: /Dil: Türkçe/ }).click();
    await page.getByRole('menuitem', { name: /English/ }).click();
    await expect.poll(() => events.find(event => event.action === 'language_change')?.props?.language).toBe('en');
  });

  test('home renders videos', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator(videoLinks).first()).toBeVisible();
  });

  test('pages without X previews do not request the widget script', async ({ page }) => {
    test.skip(process.env.E2E_CONTROLLED_CATALOG !== '1', 'Requires the synthetic catalog');
    let scriptRequests = 0;
    page.on('request', request => {
      if (request.url() === 'https://platform.twitter.com/widgets.js') scriptRequests += 1;
    });
    await gotoHydrated(page, '/login');
    expect(scriptRequests).toBe(0);
    await page.goto('/admin/aliases');
    await expect(page.getByText(/Katkıda bulunmak için giriş yap|Sign in to contribute/)).toBeVisible();
    expect(scriptRequests).toBe(0);
  });

  test('X previews load near the viewport and share one script', async ({ page }) => {
    test.skip(process.env.E2E_CONTROLLED_CATALOG !== '1', 'Requires the synthetic catalog');
    let scriptRequests = 0;
    await page.setViewportSize({ width: 390, height: 844 });
    await page.route('https://platform.twitter.com/widgets.js', route => {
      scriptRequests += 1;
      return route.fulfill({
        contentType: 'application/javascript',
        body: `window.twttr = { widgets: {
          createTweet: () => { throw new Error('Public cards must not render full tweets'); },
          load: element => {
            const quote = element.querySelector('blockquote.twitter-tweet');
            if (!quote || quote.textContent.trim()) throw new Error('Public cards must render media-only blockquotes');
            const frame = document.createElement('iframe');
            frame.title = 'Controlled X preview';
            frame.dataset.tweetId = quote.querySelector('a').href.split('/').pop();
            frame.dataset.dnt = quote.dataset.dnt;
            frame.style.width = '100%'; frame.style.height = '320px';
            setTimeout(() => element.appendChild(frame), 0);
          }
        } };`,
      });
    });
    await page.goto('/?query=fixture');
    const embeds = page.locator('[data-x-embed]');
    await expect(embeds).toHaveCount(12);
    const frames = page.locator('iframe[title="Controlled X preview"]');
    await expect(async () => {
      await embeds.first().scrollIntoViewIfNeeded();
      expect(await frames.count()).toBeGreaterThan(0);
    }).toPass({ timeout: 15_000 });
    expect(await frames.count()).toBeLessThan(12);
    await embeds.last().scrollIntoViewIfNeeded();
    await expect(embeds.last().locator('iframe')).toBeVisible();
    expect(scriptRequests).toBe(1);
    const ids = await frames.evaluateAll(items => items.map(item => item.getAttribute('data-tweet-id')));
    expect(new Set(ids).size).toBe(ids.length);
    for (const frame of await frames.all()) await expect(frame).toHaveAttribute('data-dnt', 'true');
  });

  test('blocked X previews keep the title and X link for every card', async ({ page }) => {
    test.skip(process.env.E2E_CONTROLLED_CATALOG !== '1', 'Requires the synthetic catalog');
    await page.goto('/?query=fixture');
    const embeds = page.locator('[data-x-embed]');
    await expect(embeds).toHaveCount(12);
    for (let index = 0; index < 12; index += 1) {
      const embed = embeds.nth(index);
      await expect(embed.getByText(`Fixture video ${25 - index}`, { exact: true })).toBeVisible();
      const id = await embed.getAttribute('data-x-embed');
      await expect(embed.getByRole('link', { name: /X'te aç|Open on X/ }))
        .toHaveAttribute('href', `https://x.com/i/status/${id}`);
    }
    await embeds.first().scrollIntoViewIfNeeded();
    await expect(embeds.first().getByRole('status')).toContainText(/yüklenemedi|could not be loaded/);
  });

  test('a stalled X preview times out without losing its fallback', async ({ page }) => {
    test.skip(process.env.E2E_CONTROLLED_CATALOG !== '1', 'Requires the synthetic catalog');
    await page.route('https://platform.twitter.com/widgets.js', route => route.fulfill({
      contentType: 'application/javascript',
      body: `window.twttr = { widgets: {
        createTweet: () => { throw new Error('Full tweets are not allowed'); },
        load: () => {}
      } };`,
    }));
    await page.goto('/?query=fixture');
    const first = page.locator('[data-x-embed]').first();
    await expect(first.getByText('Fixture video 25', { exact: true })).toBeVisible();
    await first.getByRole('link', { name: /X'te aç|Open on X/ }).focus();
    await expect(first.getByRole('status')).toContainText(/yüklenemedi|could not be loaded/);
    await expect(first.getByText('Fixture video 25', { exact: true })).toBeVisible();
    await expect(first.getByRole('link', { name: /X'te aç|Open on X/ })).toBeVisible();
  });

  test('video cards keep titles and annotations but show source handles only from valid data', async ({ page }) => {
    test.skip(process.env.E2E_CONTROLLED_CATALOG !== '1', 'Requires the synthetic catalog');
    await page.goto('/?query=fixture');
    const first = page.locator(videoLinks).filter({ hasText: /^Fixture video 25$/ }).locator('..');
    await expect(first.getByRole('link', { name: '@fixture_source', exact: true }))
      .toHaveAttribute('href', 'https://x.com/fixture_source');
    await expect(first.getByRole('link', { name: 'İnsanlar: Ada', exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: /^@/ })).toHaveCount(1);
    await expect(page.getByText('@bad/name', { exact: true })).toHaveCount(0);
  });

  test('search by query param shows results', async ({ page }) => {
    await page.goto('/?query=fatih%20terim');
    await expect(page.locator(videoLinks).first()).toBeVisible();
  });

  test('search hides sorting and candidate details while preserving existing sort URLs', async ({ page }) => {
    test.skip(process.env.E2E_CONTROLLED_CATALOG !== '1', 'Requires the synthetic catalog');
    await page.goto('/?query=fixture&sort=popular');
    await expect(page.locator(videoLinks).first()).toHaveAttribute('href', '/video/fixture-video-13');
    await expect(page.getByRole('combobox', { name: /Sıralama|Sort/ })).toHaveCount(0);
    await expect(page.getByText(/aday video bulundu|candidate videos found|video bulundu · Sayfa|videos found · Page/)).toHaveCount(0);
    await expect(page.getByText(/en ilgili 500 adaya|500 relevant candidates/)).toHaveCount(0);
    await page.reload();
    await expect(page.locator(videoLinks).first()).toHaveAttribute('href', '/video/fixture-video-13');
    const next = page.getByRole('button', { name: /^(Sonraki|Next)$/ });
    await expect(next).toBeEnabled();
    await next.click();
    await expect(page).toHaveURL(url => url.searchParams.get('page') === '2'
      && url.searchParams.get('query') === 'fixture' && url.searchParams.get('sort') === 'popular');
    expect(await page.locator(videoLinks).first().getAttribute('href')).not.toBe('/video/fixture-video-13');
  });

  test('video card opens a detail page by slug', async ({ page }) => {
    await page.goto('/');
    const href = await page.locator(videoLinks).first().getAttribute('href');
    expect(href).toBeTruthy();
    const response = await page.goto(href!);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole('button', { name: /favorite|favori/i }).first()).toBeVisible();
  });

  test('video download and click logging still work', async ({ page }) => {
    test.skip(process.env.E2E_CONTROLLED_CATALOG !== '1', 'Requires the synthetic catalog');
    const events: Array<{ action?: string; tweet_id?: string }> = [];
    // Beacon bodies are not readable from route handlers; exercise the fetch fallback.
    await page.addInitScript(() => { navigator.sendBeacon = () => false; });
    await page.route('**/api/log/event', route => {
      events.push(route.request().postDataJSON());
      return route.fulfill({ status: 204 });
    });
    await page.goto('/video/fixture-video-25');
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: /İndir|Download video/ }).first().click(),
    ]);
    expect(download.suggestedFilename()).toBe('Fixture video 25.mp4');
    const stream = await download.createReadStream();
    const chunks: Buffer[] = [];
    for await (const chunk of stream) chunks.push(Buffer.from(chunk));
    expect(Buffer.concat(chunks).toString()).toBe('synthetic video data');
    await expect.poll(() => events.some(event => event.action === 'download'
      && event.tweet_id === '1900000000000000025')).toBe(true);
  });

  for (const path of ['/?query=fixture&utm_source=test', '/video/fixture-video-25?utm_source=test']) {
    test(`clipboard denial offers the canonical URL on ${path}`, async ({ page }) => {
      test.skip(process.env.E2E_CONTROLLED_CATALOG !== '1', 'Requires the synthetic catalog');
      await page.addInitScript(() => {
        Object.defineProperty(navigator, 'clipboard', {
          configurable: true,
          value: { writeText: async () => { throw new DOMException('Denied', 'NotAllowedError'); } },
        });
      });
      await page.goto(path);
      await page.getByRole('button', { name: /Paylaş|Share video/ }).first().click();
      await expect(page.getByText('Link kopyalanamadı', { exact: true })).toBeVisible();
      await expect(page.getByText(`${new URL(page.url()).origin}/video/fixture-video-25`, { exact: true })).toBeVisible();
      await expect(page.getByText('Link Kopyalandı!', { exact: true })).toHaveCount(0);
    });
  }

  test('share waits for clipboard success and omits the current query string', async ({ page }) => {
    test.skip(process.env.E2E_CONTROLLED_CATALOG !== '1', 'Requires the synthetic catalog');
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: (text: string) => new Promise<void>(resolve => {
            sessionStorage.setItem('test-clipboard', text);
            window.addEventListener('test-clipboard-release', () => resolve(), { once: true });
          }),
        },
      });
    });
    await page.goto('/video/fixture-video-25?utm_source=test');
    await page.getByRole('button', { name: /Paylaş|Share video/ }).first().click();
    await expect.poll(() => page.evaluate(() => sessionStorage.getItem('test-clipboard')))
      .toBe(`${new URL(page.url()).origin}/video/fixture-video-25`);
    await expect(page.getByText('Link Kopyalandı!', { exact: true })).toHaveCount(0);
    await page.evaluate(() => window.dispatchEvent(new Event('test-clipboard-release')));
    await expect(page.getByText('Link Kopyalandı!', { exact: true })).toBeVisible();
  });

  for (const failure of ['404', '500', 'network']) {
    test(`download ${failure} failure can be retried`, async ({ page }) => {
      test.skip(process.env.E2E_CONTROLLED_CATALOG !== '1', 'Requires the synthetic catalog');
      let attempts = 0;
      await page.route('**/api/download?*', route => {
        attempts += 1;
        if (attempts === 1) {
          return failure === 'network'
            ? route.abort('failed')
            : route.fulfill({ status: Number(failure), json: { error: 'Controlled failure' } });
        }
        return route.fulfill({
          status: 200,
          headers: { 'Content-Type': 'video/mp4', 'Content-Disposition': 'attachment; filename="retry.mp4"' },
          body: 'retried video',
        });
      });
      await page.goto('/video/fixture-video-25');
      if (failure === '404') {
        await page.getByRole('button', { name: /Dil: Türkçe|Language: Türkçe/ }).click();
        await page.getByRole('menuitem', { name: /English/ }).click();
      }
      await page.getByRole('button', { name: /İndir|Download video/ }).first().click();
      await expect(page.getByText(failure === '404' ? 'Download Failed' : 'İndirme Başarısız', { exact: true })).toBeVisible();
      await expect(page.getByText(/^(İndirme başladı|Download started)$/)).toHaveCount(0);
      const [download] = await Promise.all([
        page.waitForEvent('download'),
        page.getByRole('button', { name: failure === '404' ? 'Try again' : 'Tekrar dene' }).click(),
      ]);
      expect(attempts).toBe(2);
      expect(download.suggestedFilename()).toBe('retry.mp4');
      await expect(page.getByText(failure === '404' ? 'Download started' : 'İndirme başladı', { exact: true })).toBeVisible();
    });
  }

  test('download remains pending until the response succeeds', async ({ page }) => {
    test.skip(process.env.E2E_CONTROLLED_CATALOG !== '1', 'Requires the synthetic catalog');
    let release!: () => void;
    const pending = new Promise<void>(resolve => { release = resolve; });
    await page.route('**/api/download?*', async route => {
      await pending;
      await route.fulfill({
        status: 200,
        headers: { 'Content-Type': 'video/mp4', 'Content-Disposition': 'attachment; filename="pending.mp4"' },
        body: 'video',
      });
    });
    try {
      await page.goto('/');
      await page.getByRole('button', { name: /İndir|Download video/ }).first().click();
      await expect(page.getByText('İndirme başlatılıyor...', { exact: true })).toBeVisible();
      await expect(page.getByText('İndirme başladı', { exact: true })).toHaveCount(0);
      const download = page.waitForEvent('download');
      release();
      expect((await download).suggestedFilename()).toBe('pending.mp4');
      await expect(page.getByText('İndirme başladı', { exact: true })).toBeVisible();
    } finally {
      release();
    }
  });

  test('video detail links only a valid source account', async ({ page }) => {
    test.skip(process.env.E2E_CONTROLLED_CATALOG !== '1', 'Requires the synthetic catalog');
    await page.goto('/video/fixture-video-25');
    const source = page.getByRole('link', { name: '@fixture_source' });
    await expect(source).toBeVisible();
    await expect(source).toHaveAttribute('href', 'https://x.com/fixture_source');
    await expect(source).toHaveAttribute('target', '_blank');
    await expect(source).toHaveAttribute('rel', 'noopener nofollow');
    await expect(page.getByText('Kaynak hesap:', { exact: false })).toBeVisible();
    await page.getByRole('button', { name: /Dil: Türkçe|Language: Türkçe/ }).click();
    await page.getByRole('menuitem', { name: /English/ }).click();
    await expect(page.getByText('Source account:', { exact: false })).toBeVisible();
    for (const slug of ['fixture-video-24', 'fixture-video-1']) {
      await page.goto(`/video/${slug}`);
      await expect(page.getByText('Source account:', { exact: false })).toHaveCount(0);
    }
  });

  test('video details display legacy and multi-value categories', async ({ page }) => {
    test.skip(process.env.E2E_CONTROLLED_CATALOG !== '1', 'Requires the synthetic catalog');
    await page.goto('/video/fixture-video-24');
    for (const value of ['First show', 'Second show', 'Painting', 'Theatre']) {
      const href = value.endsWith('show') ? `/?program=${encodeURIComponent(value).replaceAll('%20', '+')}` : `/?query=${encodeURIComponent(value)}`;
      await expect(page.getByRole('link', { name: value, exact: true })).toHaveAttribute('href', href);
    }
    await page.goto('/video/fixture-video-23');
    await expect(page.getByRole('link', { name: 'Legacy show', exact: true })).toBeVisible();
  });

  test('video pages advertise a generated large share image', async ({ page, request }) => {
    test.skip(process.env.E2E_CONTROLLED_CATALOG !== '1', 'Requires the synthetic catalog');
    await page.goto('/video/fixture-video-1');
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute('content', 'summary_large_image');
    const imageUrl = await page.locator('meta[property="og:image"]').getAttribute('content');
    expect(imageUrl).toBeTruthy();
    await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute('content', imageUrl!);
    const image = new URL(imageUrl!);
    const response = await request.get(`${image.pathname}${image.search}`);
    expect(response.ok()).toBeTruthy();
    expect(response.headers()['content-type']).toContain('image/png');
    const png = await response.body();
    expect(png.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
    expect(png.readUInt32BE(16)).toBe(1200);
    expect(png.readUInt32BE(20)).toBe(630);
    const missingPath = image.pathname.replace('fixture-video-1', 'zz-no-such-video-slug-000');
    expect((await request.get(`${missingPath}${image.search}`)).status()).toBe(404);
  });

  test('unknown slug returns 404', async ({ page }) => {
    const response = await page.goto('/video/zz-no-such-video-slug-000');
    expect(response?.status()).toBe(404);
  });

  test('popular page switches range filters', async ({ page }) => {
    await page.goto('/popular');
    await expect(page.getByRole('heading', { name: /Popular|Popüler/ })).toBeVisible();
    await page.getByRole('button', { name: /^(Monthly|Aylık)$/ }).click();
    await expect(page.locator(videoLinks).first()).toBeVisible();
  });

  test('popular page requests and displays this year results', async ({ page }) => {
    test.skip(process.env.E2E_CONTROLLED_CATALOG !== '1', 'Requires the synthetic catalog');
    await page.goto('/popular');
    await expect(page.locator('a[href="/video/fixture-video-25"]').first()).toBeVisible();
    await page.getByRole('button', { name: /^(This year|Bu yıl)$/ }).click();
    await expect(page.locator('a[href="/video/fixture-video-1"]').first()).toBeVisible();
    await expect(page.locator('a[href="/video/fixture-video-25"]')).toHaveCount(0);
    await page.getByRole('button', { name: /^(Monthly|Aylık)$/ }).click();
    await expect(page.locator('a[href="/video/fixture-video-25"]').first()).toBeVisible();
  });

  test('last-added and random pages render', async ({ page }) => {
    await page.goto('/last-added');
    await expect(page.locator(videoLinks).first()).toBeVisible();
    await page.goto('/random');
    await expect(page.getByRole('heading', { name: /Random|Rastgele/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /Get Another One|Başka Bir Tane Getir/ })).toBeVisible();
  });

  test('protected favorites redirects anonymous users to login', async ({ page }) => {
    await page.goto('/favorites');
    await expect(page).toHaveURL(/\/login/);
  });

  test('annotate shows sign-in gate with next param', async ({ page }) => {
    await page.goto('/annotate');
    const signIn = page.locator('a[href^="/login?next="]');
    await expect(signIn).toBeVisible();
    await expect(signIn).toHaveAttribute('href', '/login?next=%2Fannotate');
  });

  test('login and signup forms validate client-side', async ({ page }) => {
    await gotoHydrated(page, '/login');
    await page.locator('input[name="email"]').fill('not-an-email');
    await page.locator('input[name="password"]').fill('123');
    await page.locator('form button[type="submit"]').click();
    await expect(page.locator('form p[id$="-form-item-message"]')).toHaveCount(2);

    await gotoHydrated(page, '/signup');
    await page.locator('form button[type="submit"]').click();
    await expect(page.locator('form p[id$="-form-item-message"]')).toHaveCount(3);
  });

  test('wrong password shows a failure toast and stays on login', async ({ page }) => {
    await gotoHydrated(page, '/login');
    await page.locator('input[name="email"]').fill('nobody.e2e@example.com');
    await page.locator('input[name="password"]').fill('wrong-password-123');
    await page.locator('form button[type="submit"]').click();
    await expect(page.getByText(/Login Failed|Giriş Başarısız/).first()).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test('auth forms cannot submit credentials natively before hydration', async ({ browser, baseURL }) => {
    const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
    await blockExternalRequests(context);
    const page = await context.newPage();
    for (const path of ['/login', '/signup']) {
      await page.goto(path);
      await expect(page.locator('form')).toHaveAttribute('method', 'post');
      await expect(page.locator('form button[type="submit"]')).toBeDisabled();
      await page.locator('input[name="password"]').fill('should-not-leak-123');
      await page.locator('input[name="password"]').press('Enter');
      await page.waitForTimeout(500);
      expect(page.url()).not.toContain('password');
    }
    await context.close();
  });
});
