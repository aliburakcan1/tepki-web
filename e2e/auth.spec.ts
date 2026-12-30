import { expect, test, type Page } from './fixtures/offline';

const email = process.env.E2E_EMAIL;
const password = process.env.E2E_PASSWORD;
const isAdmin = process.env.E2E_IS_ADMIN === '1';
const tweetId = process.env.E2E_TWEET_ID ?? '1876766793475215446';

test.describe.configure({ mode: 'serial' });
test.skip(!email || !password, 'Set E2E_EMAIL and E2E_PASSWORD for a disposable test account');

const avatar = 'header button.rounded-full';
const addFav = /Add to favorites|Favorilere ekle/;
const removeFav = /Remove from favorites|Favorilerden çıkar/;

// Auth forms enable submit only after hydration; filling earlier gets wiped by hydration
async function gotoHydrated(page: Page, url: string) {
  await page.goto(url);
  await expect(page.locator('form button[type="submit"]')).toBeEnabled();
}

async function login(page: Page, next = '/') {
  await gotoHydrated(page, `/login?next=${encodeURIComponent(next)}`);
  await page.locator('input[name="email"]').fill(email!);
  await page.locator('input[name="password"]').fill(password!);
  await page.locator('form button[type="submit"]').click();
  await expect(page.locator(avatar)).toBeVisible();
  await expect(page).toHaveURL(url => url.pathname === next);
}

test('login honours a safe next param', async ({ page }) => {
  await login(page, '/contributions');
});

test('login ignores an off-site next param', async ({ page }) => {
  await gotoHydrated(page, '/login?next=//evil.example.com/x');
  await page.locator('input[name="email"]').fill(email!);
  await page.locator('input[name="password"]').fill(password!);
  await page.locator('form button[type="submit"]').click();
  await expect(page.locator(avatar)).toBeVisible();
  await expect(page).toHaveURL(url => url.origin !== 'https://evil.example.com' && url.pathname === '/');
});

test('favorite round-trip persists across reloads', async ({ page }) => {
  test.setTimeout(120_000);
  await login(page);
  const href = await page.locator('a[href^="/video/"]').first().getAttribute('href');
  // The detail page's own favorite button exposes aria-busy until Firestore favorites load
  const mainFav = page.locator('button[aria-busy="false"]').first();
  const toast = (text: RegExp) => expect(page.getByText(text).first()).toBeVisible({ timeout: 30_000 });
  const added = /Added to Favorites|Favorilere eklendi/;
  const removed = /Removed from Favorites|Favorilerden çıkarıldı/;

  await page.goto(href!);
  await expect(mainFav).toBeVisible({ timeout: 30_000 });
  if (removeFav.test((await mainFav.getAttribute('aria-label')) ?? '')) {
    await mainFav.click();
    await toast(removed);
  }
  await expect(mainFav).toHaveAttribute('aria-label', addFav);
  await mainFav.click();
  await toast(added);
  await expect(mainFav).toHaveAttribute('aria-label', removeFav);

  await page.goto('/favorites');
  await expect(page.locator(`a[href="${href}"]`).first()).toBeVisible({ timeout: 30_000 });
  await page.reload();
  await expect(page.locator(`a[href="${href}"]`).first()).toBeVisible({ timeout: 30_000 });

  await page.goto(href!);
  await expect(mainFav).toHaveAttribute('aria-label', removeFav, { timeout: 30_000 });
  await mainFav.click();
  await toast(removed);
  await page.goto('/favorites');
  await expect(page.getByText(/haven't favorited|Henüz hiç video favorilemediniz/)).toBeVisible({ timeout: 30_000 });
  await expect(page.locator(`a[href="${href}"]`)).toHaveCount(0);
});

test('annotate resolves a tweet URL and opens the editor', async ({ page }) => {
  test.skip(!isAdmin, 'Requires an administrator test account');
  await login(page, '/annotate');
  await page.locator('#tweet-input').fill(`https://x.com/someone/status/${tweetId}`);
  await page.locator('form button[type="submit"]').click();
  await expect(page).toHaveURL(new RegExp(`/annotate/${tweetId}$`));
  await expect(page.locator('a[href="/contributions"]').first()).toBeVisible();
});

test('contributions page lists my contribution', async ({ page }) => {
  test.skip(!isAdmin, 'Requires an administrator test account with a contribution');
  await login(page, '/contributions');
  await expect(page.locator(`a[href="/annotate/${tweetId}"]`).first()).toBeVisible();
});

test('legacy review URL redirects to contribution history', async ({ page }) => {
  await login(page);
  await page.goto('/admin/annotations');
  await expect(page).toHaveURL(url => url.pathname === '/contributions');
  await expect(page.locator('a[href="/admin/annotations"]')).toHaveCount(0);
});

test('annotation entry and editor require an administrator', async ({ page }) => {
  await login(page, '/annotate');
  if (isAdmin) {
    await expect(page.locator('#tweet-input')).toBeVisible();
    await expect(page.locator('header a[href="/annotate"]:visible')).toHaveCount(1);
  } else {
    await expect(page.locator('p[role="alert"]').filter({ hasText: /admin|yönetici/i })).toBeVisible();
    await expect(page.locator('a[href="/annotate"]')).toHaveCount(0);
    await expect(page.locator('#tweet-input')).toHaveCount(0);
    await page.goto(`/annotate/${tweetId}`);
    await expect(page.locator('p[role="alert"]').filter({ hasText: /admin|yönetici/i })).toBeVisible();
  }
});

test('logout returns to anonymous state', async ({ page }) => {
  await login(page);
  await page.locator(avatar).click();
  await page.getByRole('menuitem', { name: /Log out|Çıkış Yap/ }).click();
  await expect(page.locator(avatar)).toHaveCount(0);
  await page.goto('/favorites');
  await expect(page).toHaveURL(/\/login/);
});
