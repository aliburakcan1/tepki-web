import { expect, test } from './fixtures/offline';

test.describe('controlled latest-video pagination', () => {
  test.skip(process.env.E2E_CONTROLLED_CATALOG !== '1', 'Requires the documented 25-video fixture backend');

  test.beforeEach(async ({ page }) => {
    await page.route(/https:\/\/(?:platform|syndication)\.twitter\.com\//, route => route.abort());
  });

  test('next, previous, reload, and terminal pages preserve the correct catalog slice', async ({ page }) => {
    await page.goto('/last-added');
    const links = page.locator('a[href^="/video/"]');
    const next = page.getByRole('button', { name: /^(Next|Sonraki)$/ });
    const previous = page.getByRole('button', { name: /^(Previous|Önceki)$/ });
    await expect(links).toHaveCount(12);
    await expect(links.first()).toHaveText('Fixture video 25');
    await expect(previous).toBeDisabled();
    await expect(next).toBeEnabled();

    await next.click();
    await expect(page).toHaveURL(/\/last-added\?page=2$/);
    await expect(links.first()).toHaveText('Fixture video 13');
    await expect(links).toHaveCount(12);
    await page.reload();
    await expect(links.first()).toHaveText('Fixture video 13');
    await expect(previous).toBeEnabled();

    await next.click();
    await expect(page).toHaveURL(/\/last-added\?page=3$/);
    await expect(links).toHaveCount(1);
    await expect(links.first()).toHaveText('Fixture video 1');
    await expect(next).toBeDisabled();
    await previous.click();
    await expect(links.first()).toHaveText('Fixture video 13');
    await expect(next).toBeEnabled();

    await page.goto('/last-added?page=4');
    await expect(links).toHaveCount(0);
    await expect(next).toBeDisabled();
    await expect(previous).toBeEnabled();
    await previous.click();
    await expect(links.first()).toHaveText('Fixture video 1');
  });

  test('invalid page parameters normalize to the first page', async ({ page }) => {
    for (const value of ['0', '-1', 'invalid', '1.5']) {
      await page.goto(`/last-added?page=${value}`);
      await expect(page.locator('a[href^="/video/"]').first()).toHaveText('Fixture video 25');
      await expect(page.getByRole('button', { name: /^(Previous|Önceki)$/ })).toBeDisabled();
    }
  });
});
