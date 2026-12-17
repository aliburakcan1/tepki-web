import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from './fixtures/offline';

test.skip(process.env.E2E_CONTROLLED_CATALOG !== '1', 'Requires the synthetic catalog');

test.beforeEach(async ({ page }) => {
  await page.route(/https:\/\/(?:platform|syndication)\.twitter\.com\//, route => route.abort());
  await page.route('https://firestore.googleapis.com/**', route => route.abort());
});

async function setThemeAndWaitForAnimations(page: Page, dark: boolean) {
  await page.evaluate(async value => {
    document.documentElement.classList.toggle('dark', value);
    // Theme changes start CSS transitions on the next frame.
    await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    for (let attempt = 0; attempt < 4; attempt++) {
      const finite = document.getAnimations().filter(animation =>
        animation.effect?.getComputedTiming().iterations !== Infinity
        && animation.playState !== 'finished'
        && animation.playState !== 'idle',
      );
      if (finite.length) {
        await Promise.allSettled(finite.map(animation => animation.finished));
      } else {
        await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
        if (!document.getAnimations().some(animation =>
          animation.effect?.getComputedTiming().iterations !== Infinity
          && animation.playState !== 'finished'
          && animation.playState !== 'idle',
        )) return;
      }
    }
  }, dark);
}

for (const [name, path, embedCount] of [
  ['home', '/', 36],
  ['search results', '/?query=fixture', 12],
  ['popular', '/popular', 12],
  ['last added', '/last-added', 12],
  ['video', '/video/fixture-video-25', 9],
  ['login', '/login', 0],
] as const) {
  test(`${name} has no serious or critical axe violations`, async ({ page }) => {
    await page.goto(path);
    if (path === '/login') await expect(page.locator('form button[type="submit"]')).toBeEnabled();
    else await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
    if (embedCount) await expect(page.locator('[data-x-embed]')).toHaveCount(embedCount);
    await page.waitForLoadState('networkidle');
    for (const dark of [false, true]) {
      await setThemeAndWaitForAnimations(page, dark);
      const results = await new AxeBuilder({ page }).analyze();
      const violations = results.violations
        .filter(violation => violation.impact === 'serious' || violation.impact === 'critical')
        .map(violation => ({ id: violation.id, impact: violation.impact, nodes: violation.nodes.map(node => node.target) }));
      expect(violations, dark ? 'dark theme' : 'light theme').toEqual([]);
    }
  });
}

test('search, navigation and language have localized names', async ({ page }) => {
  await page.goto('/?query=fixture');
  await expect(page.getByRole('heading', { level: 1, name: /Tepki.*tepki videolarını keşfet/i })).toBeVisible();
  await expect(page.getByRole('searchbox', { name: 'Video ara' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Ana gezinme' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Hesap gezinme' })).toBeVisible();
  await page.getByRole('button', { name: 'Dil: Türkçe' }).click();
  await page.getByRole('menuitem', { name: /English/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: /Tepki.*discover reaction videos/i })).toBeVisible();
  await expect(page.getByRole('searchbox', { name: 'Search videos' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Primary navigation' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Account navigation' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Language: English' })).toBeVisible();
});

test('tag animation pauses on hover and keyboard focus without an extra control', async ({ page }) => {
  await page.goto('/');
  const pause = page.getByRole('button', { name: /Etiket hareketini durdur|Pause moving tags/ });
  await expect(pause).toHaveCount(0);
  const track = page.locator('#tag-cloud-track');
  await page.getByRole('region', { name: 'Video etiketleri' }).hover();
  await expect(track).toHaveCSS('animation-play-state', 'paused');
  await page.getByRole('heading', { level: 1 }).hover();
  await expect(track).toHaveCSS('animation-play-state', 'running');
  await tabUntilFocused(page, '#tag-cloud-track button');
  await expect(track).toHaveCSS('animation-play-state', 'paused');
  await page.getByRole('searchbox').focus();
  await expect(track).toHaveCSS('animation-play-state', 'running');
});

test.describe('touch controls', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

  test('tags remain usable by touch without an extra pause button', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('button', { name: /Etiket hareketini durdur|Pause moving tags/ })).toHaveCount(0);
    const tag = page.getByRole('button', { name: /#fixture/ });
    await page.getByRole('region', { name: 'Video etiketleri' }).scrollIntoViewIfNeeded();
    const bounds = await tag.boundingBox();
    await page.touchscreen.tap(bounds!.x + bounds!.width / 2, bounds!.y + bounds!.height / 2);
    await expect(page).toHaveURL(/query=fixture/);
  });
});

async function tabUntilFocused(page: Page, selector: string, limit = 80) {
  for (let index = 0; index < limit; index += 1) {
    await page.keyboard.press('Tab');
    if (await page.locator(selector).first().evaluate(element => element === document.activeElement)) return;
  }
  throw new Error(`Could not reach ${selector} by keyboard`);
}

test('reduced-motion preference keeps tags stationary without a pause control', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('#tag-cloud-track')).toHaveCSS('animation-name', 'none');
  await expect(page.getByRole('button', { name: /Etiket hareketini durdur|Pause moving tags/ })).toHaveCount(0);
});

test('keyboard focus follows navigation and returns from the info dialog', async ({ page }) => {
  await page.goto('/?query=fixture');
  const navigation = page.getByRole('navigation', { name: 'Ana gezinme' });
  await expect(navigation).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.locator('header a').first()).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(navigation.getByRole('link', { name: 'Popüler' })).toBeFocused();
  await tabUntilFocused(page, 'input[type="search"]');
  const search = page.getByRole('searchbox', { name: 'Video ara' });
  const focusStyle = await search.evaluate(element => {
    const style = getComputedStyle(element);
    return { outline: style.outlineStyle, shadow: style.boxShadow };
  });
  expect(focusStyle.outline !== 'none' || focusStyle.shadow !== 'none').toBe(true);

  await page.goto('/popular');
  const info = page.getByRole('button', { name: 'Daha fazla bilgi' }).first();
  await expect(info).toBeVisible();
  await tabUntilFocused(page, 'button[aria-label="Daha fazla bilgi"]');
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('alertdialog');
  await expect(dialog).toBeVisible();
  expect(await dialog.evaluate(element => element.contains(document.activeElement))).toBe(true);
  await page.keyboard.press('Tab');
  expect(await dialog.evaluate(element => element.contains(document.activeElement))).toBe(true);
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(info).toBeFocused();
});

test('muted introductory text meets 4.5:1 contrast in light and dark themes', async ({ page }) => {
  await page.goto('/');
  const text = page.getByText('Bir içerik evreni keşfedin', { exact: false });
  for (const dark of [false, true]) {
    await setThemeAndWaitForAnimations(page, dark);
    const colors = await text.evaluate(element => ({
      foreground: getComputedStyle(element).color,
      background: getComputedStyle(document.body).backgroundColor,
    }));
    const luminance = (color: string) => {
      const channels = color.match(/[\d.]+/g)?.slice(0, 3).map(Number);
      if (!channels || channels.length !== 3) throw new Error(`Unexpected color: ${color}`);
      const linear = channels.map(channel => {
        const value = channel / 255;
        return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
    };
    const values = [luminance(colors.foreground), luminance(colors.background)].sort((a, b) => b - a);
    expect((values[0] + 0.05) / (values[1] + 0.05), `${dark ? 'dark' : 'light'} theme`).toBeGreaterThanOrEqual(4.5);
  }
});
