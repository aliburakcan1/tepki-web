import { expect, test } from './fixtures/offline';
import type { APIRequestContext, BrowserContext } from '@playwright/test';

async function failNext(
  request: APIRequestContext,
  context: BrowserContext,
  baseURL: string,
  session: string,
  endpoint: string,
  status: number | 'timeout',
  body?: object,
) {
  await context.addCookies([{ name: 'tepki_user_id', value: session, url: baseURL }]);
  const port = process.env.E2E_CATALOG_PORT || '8127';
  const response = await request.post(`http://127.0.0.1:${port}/__fixture__/fail-next`, {
    data: { session, endpoint, status, body },
  });
  expect(response.ok()).toBe(true);
}

test.describe('backend failure states', () => {
  test.skip(process.env.E2E_CONTROLLED_CATALOG !== '1', 'Requires the synthetic catalog');

  test('popular distinguishes a server error from empty and retries in the selected language', async ({ page, context, request, baseURL }) => {
    await failNext(request, context, baseURL!, 'failure-popular', '/api/get_popular_videos', 500);
    await page.goto('/popular');
    const alert = page.getByRole('main').getByRole('alert');
    await expect(alert).toContainText('Popüler videolar yüklenemedi.');
    await expect(page.getByText('Popüler video bulunamadı.')).toHaveCount(0);
    await page.getByRole('button', { name: /Dil: Türkçe|Language: Türkçe/ }).click();
    await page.getByRole('menuitem', { name: /English/ }).click();
    await expect(alert).toContainText('Popular videos could not be loaded.');
    await alert.getByRole('button', { name: 'Try again' }).click();
    await expect(alert).toHaveCount(0);
    await expect(page.locator('a[href^="/video/"]').first()).toBeVisible();
  });

  test('a successful empty popular response remains an empty state', async ({ page, context, request, baseURL }) => {
    await failNext(request, context, baseURL!, 'empty-popular', '/api/get_popular_videos', 200, { videos: [] });
    await page.goto('/popular');
    await expect(page.getByText('Popüler video bulunamadı.')).toBeVisible();
    await expect(page.getByRole('main').getByRole('alert')).toHaveCount(0);
  });

  for (const status of [429, 'timeout'] as const) {
    test(`tag section recovers from ${status} while search results remain usable`, async ({ page, context, request, baseURL }) => {
      await failNext(request, context, baseURL!, `failure-tags-${status}`, '/api/suggestions', status);
      await page.goto('/?query=fixture');
      await expect(page.locator('a[href^="/video/"]').first()).toBeVisible();
      const tags = page.getByRole('region', { name: 'Video etiketleri' });
      await expect(tags.getByRole('alert')).toContainText('Etiketler yüklenemedi.', { timeout: 25_000 });
      await tags.getByRole('button', { name: 'Tekrar dene' }).click();
      await expect(tags.getByRole('button', { name: /#fixture/ })).toBeVisible();
    });
  }

  test('the info dialog shows a retryable failure instead of empty details', async ({ page, context, request, baseURL }) => {
    await failNext(request, context, baseURL!, 'failure-details', '/api/get_video_details', 500);
    await page.goto('/?query=fixture');
    await page.getByRole('button', { name: 'Daha fazla bilgi' }).first().click();
    const dialog = page.getByRole('alertdialog');
    const alert = dialog.getByRole('alert');
    await expect(alert).toContainText('Video detayları yüklenemedi.');
    await alert.getByRole('button', { name: 'Tekrar dene' }).click();
    await expect(alert).toHaveCount(0);
    await expect(dialog.getByRole('button', { name: 'Kapat' })).toBeVisible();
  });
});
