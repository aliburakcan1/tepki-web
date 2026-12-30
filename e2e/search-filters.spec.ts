import AxeBuilder from '@axe-core/playwright';
import { expect, test } from './fixtures/offline';
import type { APIRequestContext, Page } from '@playwright/test';

const fixture = `http://127.0.0.1:${process.env.E2E_CATALOG_PORT || '8127'}`;
const cards = 'a[href^="/video/"]';

async function openFilters(page: Page) {
  const trigger = page.getByRole('button', { name: /^(Arama filtreleri|Search filters)/ });
  if (await trigger.getAttribute('aria-expanded') !== 'true') await trigger.click();
}

async function captured(request: APIRequestContext, session: string, expected: object) {
  await expect.poll(async () => (await request.get(
    `${fixture}/__fixture__/search-request?session=${encodeURIComponent(session)}`,
  )).json()).toEqual(expected);
}

test.describe('shareable search filters', () => {
  test.skip(process.env.E2E_CONTROLLED_CATALOG !== '1', 'Requires the synthetic catalog');
  let session: string;
  test.beforeEach(async ({ context, baseURL }, info) => {
    session = `filters-${info.title.replace(/\W/g, '-')}`;
    await context.addCookies([{ name: 'tepki_sid', value: session, url: baseURL! }]);
  });

  test('a direct annotation program link loads its filtered results', async ({ page, request }) => {
    await page.goto('/?program=The+Sopranos');
    await expect(page.getByText('Bu filtrelerle eşleşen video bulunamadı.')).toBeVisible();
    await captured(request, session, {
      query: '', page: 1, limit: 12, sort: 'relevance', filters: { program: ['The Sopranos'] },
    });
    await page.goto('/?program=First+show');
    await expect(page.locator(cards)).toHaveCount(12);
    await captured(request, session, {
      query: '', page: 1, limit: 12, sort: 'relevance', filters: { program: ['First show'] },
    });
  });

  test('direct multi-value URL survives pagination, reload and history', async ({ page, request }) => {
    await page.goto('/?query=fixture&sort=newest&page=2&people=Ada&people=Grace');
    await expect(page.locator(cards)).toHaveCount(12);
    await captured(request, session, {
      query: 'fixture', page: 2, limit: 12, sort: 'newest', filters: { people: ['Ada', 'Grace'] },
    });
    await openFilters(page);
    await expect(page.getByRole('button', { name: 'Filtreyi kaldır: Ada' })).toBeVisible();
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Sonraki', exact: true }).click();
    await expect(page).toHaveURL(/page=3/);
    await expect(page.locator(cards)).toHaveCount(1);
    await page.goBack();
    await expect(page).toHaveURL(/page=2/);
    await expect(page.locator(cards)).toHaveCount(12);
    await page.goForward();
    await expect(page.locator(cards)).toHaveCount(1);
    await page.reload();
    await expect(page.locator(cards)).toHaveCount(1);
    const params = new URL(page.url()).searchParams;
    expect(params.get('page')).toBe('3');
    expect(params.get('sort')).toBe('newest');
    expect(params.getAll('people')).toEqual(['Ada', 'Grace']);
    await captured(request, session, {
      query: 'fixture', page: 3, limit: 12, sort: 'newest', filters: { people: ['Ada', 'Grace'] },
    });
  });

  test('keyboard typeahead selects canonical aliases and query edits preserve filters', async ({ page, request }) => {
    await page.goto('/?query=fixture&page=3&sort=popular');
    await page.waitForLoadState('networkidle');
    await openFilters(page);
    const input = page.getByRole('combobox', { name: 'İnsanlar', exact: true });
    await input.fill('char');
    await expect(page.getByRole('option', { name: 'Ada (20)' })).toBeVisible();
    await input.press('ArrowDown');
    await input.press('Enter');
    await expect(page.getByRole('button', { name: 'Filtreyi kaldır: Ada' })).toBeVisible();
    await captured(request, session, {
      query: 'fixture', page: 1, limit: 12, sort: 'popular', filters: { people: ['Ada'] },
    });
    await page.keyboard.press('Escape');
    const search = page.getByRole('searchbox', { name: 'Video ara' });
    await search.fill('another query');
    await search.press('Enter');
    await expect(page).toHaveURL(/query=another/);
    expect(new URL(page.url()).searchParams.get('people')).toBe('Ada');
    await openFilters(page);
    await page.getByRole('button', { name: 'Filtreyi kaldır: Ada' }).click();
    await expect(page.getByRole('button', { name: 'Filtreyi kaldır: Ada' })).toHaveCount(0);
    const params = new URL(page.url()).searchParams;
    expect(params.get('query')).toBe('another query');
    expect(params.get('sort')).toBe('popular');
    expect(params.has('people')).toBe(false);
  });

  test('empty and malformed filtered URLs offer clearing without dropping query or sort', async ({ page }) => {
    await page.goto('/?query=fixture&sort=newest&people=Unknown');
    await expect(page.getByText('Bu filtrelerle eşleşen video bulunamadı.')).toBeVisible();
    await expect(page.getByText('İçerik yüklenemedi. Lütfen tekrar deneyin.')).toHaveCount(0);
    await page.getByRole('button', { name: 'Filtreleri temizle' }).last().click();
    await expect(page.locator(cards)).toHaveCount(12);
    expect(new URL(page.url()).searchParams.get('sort')).toBe('newest');
    expect(new URL(page.url()).searchParams.get('query')).toBe('fixture');
    await page.setViewportSize({ width: 320, height: 844 });
    await page.goto(`/?query=fixture&sort=popular&${Array(6).fill('people=Ada').join('&')}`);
    await expect(page.getByRole('alert').filter({ hasText: 'URL’deki filtreler geçersiz.' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await expect(page.locator(cards)).toHaveCount(0);
    await page.getByRole('button', { name: 'Filtreleri temizle' }).click();
    await expect(page.locator(cards)).toHaveCount(12);
    expect(new URL(page.url()).searchParams.get('sort')).toBe('popular');
  });

  test('server actions do not refetch the page and repeat its search', async ({ page }) => {
    const refetches: string[] = [];
    page.on('request', request => {
      const headers = request.headers();
      if (headers['rsc'] && !headers['next-router-prefetch'] && request.url().includes('people=Ada')) {
        refetches.push(request.url());
      }
    });
    const action = page.waitForResponse(response => Boolean(response.request().headers()['next-action']));
    await page.goto('/?people=Ada');
    await action;
    await expect(page.locator(cards)).toHaveCount(12);
    await page.waitForLoadState('networkidle');
    expect(refetches).toEqual([]);
  });

  test('filtered service failures do not become empty results and retry fetches fresh data', async ({ page, request }) => {
    expect((await request.post(`${fixture}/__fixture__/fail-next`, {
      data: { session, endpoint: '/api/videos', status: 503 },
    })).ok()).toBe(true);
    await page.goto('/?people=Ada');
    await expect(page.getByText('İçerik yüklenemedi. Lütfen tekrar deneyin.')).toBeVisible();
    await expect(page.getByText('Bu filtrelerle eşleşen video bulunamadı.')).toHaveCount(0);
    await page.getByRole('button', { name: 'Tekrar dene', exact: true }).click();
    await expect(page.locator(cards)).toHaveCount(12);
    await captured(request, session, {
      query: '', page: 1, limit: 12, sort: 'relevance', filters: { people: ['Ada'] },
    });
  });

  test('suggestions appear only after at least 3 letters', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await openFilters(page);
    const input = page.getByRole('combobox', { name: 'İnsanlar', exact: true });
    await input.click();
    await expect(page.getByText('Önerileri görmek için en az 3 harf yazın.')).toBeVisible();
    await expect(page.getByRole('option')).toHaveCount(0);
    await input.fill('Ad');
    await page.waitForTimeout(500);
    await expect(page.getByRole('option')).toHaveCount(0);
    await input.fill('Ada');
    await expect(page.getByRole('option', { name: 'Ada (20)' })).toBeVisible();
    await expect(page.getByText('Önerileri görmek için en az 3 harf yazın.')).toHaveCount(0);
  });

  test('vocabulary errors have a usable retry instead of no-label fallback', async ({ page, request }) => {
    expect((await request.post(`${fixture}/__fixture__/fail-next`, {
      data: { session, endpoint: '/api/filter-vocabulary', status: 429 },
    })).ok()).toBe(true);
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await openFilters(page);
    await page.getByRole('combobox', { name: 'İnsanlar', exact: true }).fill('Ada');
    const alert = page.getByRole('alert').filter({ hasText: 'Filtre etiketleri yüklenemedi.' });
    await expect(alert).toBeVisible();
    await expect(page.getByText('Eşleşen etiket yok.')).toHaveCount(0);
    await alert.getByRole('button', { name: 'Tekrar dene' }).click();
    await expect(page.getByRole('option', { name: 'Ada (20)' })).toBeVisible();
  });

  test('metadata links, localized groups, mobile layout and open typeahead are accessible', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('/video/fixture-video-24');
    await expect(page.getByRole('link', { name: 'First show', exact: true })).toHaveAttribute('href', '/?program=First+show');
    await page.getByRole('link', { name: 'First show', exact: true }).click();
    await openFilters(page);
    await expect(page.getByRole('button', { name: 'Filtreyi kaldır: First show' })).toBeVisible();
    await page.waitForLoadState('networkidle');
    await page.goto('/?people=Ada');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('button', { name: 'Dil: Türkçe' }).click();
    await page.getByRole('menuitem', { name: /English/ }).click();
    await openFilters(page);
    await expect(page.getByRole('region', { name: 'Search filters' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Remove filter: Ada' })).toBeVisible();
    const people = page.getByRole('combobox', { name: 'People', exact: true });
    await expect(people).toBeVisible();
    await page.getByRole('combobox', { name: 'Program', exact: true }).fill('First');
    await expect(page.getByRole('option', { name: /First show/ })).toBeVisible();
    for (const dark of [false, true]) {
      await page.evaluate(async value => {
        document.documentElement.classList.toggle('dark', value);
        await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
        await Promise.allSettled(document.getAnimations().filter(animation =>
          animation.effect?.getComputedTiming().iterations !== Infinity).map(animation => animation.finished));
      }, dark);
      const result = await new AxeBuilder({ page }).analyze();
      expect(result.violations.filter(violation => ['serious', 'critical'].includes(violation.impact ?? ''))
        .map(violation => ({ id: violation.id, targets: violation.nodes.map(node => node.target) }))).toEqual([]);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    expect(errors).toEqual([]);
  });

  test('filters stay compact by search and the panel fits narrow touch screens', async ({ page }) => {
    for (const width of [320, 390, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto('/?people=Ada&program=First+show');
      const trigger = page.getByRole('button', { name: /^Arama filtreleri/ });
      await expect(trigger).toHaveText('Arama filtreleri (2)');
      await expect(page.getByRole('combobox', { name: 'İnsanlar', exact: true })).toHaveCount(0);
      const search = await page.getByRole('search').boundingBox();
      const button = await trigger.boundingBox();
      expect(Math.abs(button!.y - search!.y)).toBeLessThanOrEqual(search!.height + 10);
      const resultsHeading = page.getByRole('heading', { name: 'Sonuçlar:', exact: true });
      const results = await resultsHeading.boundingBox();
      await trigger.click();
      const dialog = page.getByRole('dialog', { name: 'Arama filtreleri', exact: true });
      await expect(dialog).toBeVisible();
      await expect(page.getByRole('button', { name: 'Filtreyi kaldır: Ada' })).toBeVisible();
      const bounds = await dialog.boundingBox();
      expect(bounds!.x).toBeGreaterThanOrEqual(0);
      expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width);
      expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(844);
      expect((await resultsHeading.boundingBox())!.y).toBe(results!.y);
      await page.getByRole('combobox', { name: 'Spor', exact: true }).fill('Foot');
      await expect(page.getByRole('option', { name: /Football/ })).toBeVisible();
      await page.getByRole('option', { name: /Football/ }).click();
      await expect(trigger).toHaveText('Arama filtreleri (3)');
      await page.keyboard.press('Escape');
      await expect(dialog).toHaveCount(0);
      await expect(trigger).toBeFocused();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    }
  });
});
