import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { BlobSource, Input, MP4 } from 'mediabunny';
import { expect, test } from './fixtures/offline';

const fixture = (name: string) => path.join(process.cwd(), 'e2e', 'fixtures', name);
const card = (page: import('@playwright/test').Page, title: string) =>
  page.locator('.rounded-lg.border.bg-card').filter({ has: page.getByRole('link', { name: title, exact: true }) });

test.describe('sound sticker', () => {
  test.skip(process.env.E2E_CONTROLLED_CATALOG !== '1', 'Requires the synthetic catalog');
  test.setTimeout(120_000);

  test.beforeEach(async ({ page }) => {
    await page.route(/https:\/\/(?:platform|syndication)\.twitter\.com\//, route => route.abort());
  });

  test('only short known durations offer the action, including on the detail page', async ({ page }) => {
    await page.goto('/last-added');
    await expect(card(page, 'Fixture video 25').getByRole('button', { name: 'Sesli Sticker Yap' })).toBeVisible();
    await expect(card(page, 'Fixture video 24').getByRole('button', { name: 'Sesli Sticker Yap' })).toHaveCount(0);
    await expect(card(page, 'Fixture video 23').getByRole('button', { name: 'Sesli Sticker Yap' })).toHaveCount(0);
    await page.goto('/video/fixture-video-25');
    await expect(page.getByRole('button', { name: 'Sesli Sticker Yap' }).first()).toBeVisible();
  });

  test('creates a square MP4 retaining audio and handles silent sources explicitly', async ({ page }) => {
    let file = 'sticker-sound.mp4';
    await page.route('**/api/download?*', route => route.fulfill({
      path: fixture(file),
      contentType: 'video/mp4',
    }));
    await page.goto('/last-added');
    await card(page, 'Fixture video 25').getByRole('button', { name: 'Sesli Sticker Yap' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText('WhatsApp’ta sesli sticker', { exact: false })).toBeVisible();
    await dialog.getByLabel('Kare çerçeve konumu').focus();
    await dialog.getByLabel('Kare çerçeve konumu').press('End');
    await dialog.getByRole('button', { name: 'MP4 oluştur' }).click();
    await expect(dialog.getByRole('link', { name: 'MP4 indir' })).toBeVisible({ timeout: 90_000 });
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      dialog.getByRole('link', { name: 'MP4 indir' }).click(),
    ]);
    const bytes = await readFile(await download.path());
    const input = new Input({ source: new BlobSource(new Blob([bytes])), formats: [MP4] });
    try {
      const video = await input.getPrimaryVideoTrack();
      const audio = await input.getPrimaryAudioTrack();
      expect(video).not.toBeNull();
      expect(audio).not.toBeNull();
      expect(await video!.getCodec()).toBe('avc');
      expect(await audio!.getCodec()).toBe('aac');
      expect(await video!.getDisplayWidth()).toBe(await video!.getDisplayHeight());
      expect(await input.computeDuration()).toBeLessThanOrEqual(5);
    } finally {
      input.dispose();
    }

    await dialog.getByRole('button', { name: 'İptal' }).click();
    file = 'sticker-silent.mp4';
    await card(page, 'Fixture video 25').getByRole('button', { name: 'Sesli Sticker Yap' }).click();
    await expect(page.getByRole('alert')).toHaveText('Bu videoda kullanılabilir bir ses parçası bulunamadı.');

    await page.getByRole('dialog').getByRole('button', { name: 'İptal' }).click();
    file = 'sticker-too-long.mp4';
    await card(page, 'Fixture video 25').getByRole('button', { name: 'Sesli Sticker Yap' }).click();
    await expect(page.getByRole('alert')).toHaveText('Video 5 saniyeden uzun veya süresi doğrulanamadı.');
  });
});
