import { expect, test, type Page } from './fixtures/offline';

test.skip(process.env.E2E_CONTROLLED_ANNOTATIONS !== '1', 'Uses synthetic Firebase and annotation API responses only');

const tweetId = '1942141071560937982';
const newTweetId = '1942141071560937999';
const fields = {
  title: 'Controlled published annotation', content: 'Published dialogue',
  people: ['Person'], tags: ['Tag'], program: ['Example show'], music: ['Example song'], animal: [], sport: [], art: [],
};
const vocabulary = ['Şaşkın', 'Komik', 'Kızgın'];
const calls: string[] = [];
let savedFields: typeof fields | null = null;

async function prepare(page: Page) {
  calls.length = 0;
  savedFields = null;
  let draft: typeof fields | null = null;
  let trending = false;
  let aliases: Array<{
    id: string; canonical_name: string; aliases: string[]; revision: number; updated_at: string;
  }> = [];
  let noiseTerms: Array<{ id: string; phrase: string; revision: number; updated_at: string }> = [];
  const now = Math.floor(Date.now() / 1000);
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? 'tepki-social';
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const token = `${encode({ alg: 'RS256', typ: 'JWT' })}.${encode({
    iss: `https://securetoken.google.com/${projectId}`, aud: projectId,
    sub: 'controlled-annotation-admin', user_id: 'controlled-annotation-admin',
    iat: now, exp: now + 3600, auth_time: now, admin: true,
    email: 'annotation-test@example.test',
    firebase: { sign_in_provider: 'password', identities: { email: ['annotation-test@example.test'] } },
  })}.synthetic-signature`;
  await page.route('https://identitytoolkit.googleapis.com/**', async route => {
    const user = {
      localId: 'controlled-annotation-admin', email: 'annotation-test@example.test',
      displayName: 'Controlled Admin', emailVerified: true,
      providerUserInfo: [{ providerId: 'password', email: 'annotation-test@example.test' }],
    };
    await route.fulfill({ json: route.request().url().includes('accounts:lookup')
      ? { users: [user] }
      : { ...user, idToken: token, refreshToken: 'synthetic-refresh-token', expiresIn: '3600' } });
  });
  await page.route('https://securetoken.googleapis.com/**', route => route.fulfill({
    json: { access_token: token, id_token: token, refresh_token: 'synthetic-refresh-token', expires_in: '3600', user_id: 'controlled-annotation-admin' },
  }));
  await page.route('**/api/log/click', route => route.fulfill({ json: { success: true } }));
  await page.route('https://firestore.googleapis.com/**', route => route.abort());
  await page.route('https://platform.twitter.com/widgets.js', route => route.fulfill({
    contentType: 'application/javascript',
    body: `window.twttr = { widgets: { createTweet: async (id, el) => {
      const frame = document.createElement('iframe'); frame.title = 'Controlled tweet preview';
      frame.style.width = '100%'; frame.style.height = '300px'; el.appendChild(frame); return frame;
    }, load: () => {} } };`,
  }));
  await page.route('**/api/annotations/**', async route => {
    const url = new URL(route.request().url());
    const path = url.pathname.replace('/api/annotations/', '');
    if (path === 'me') return route.fulfill({ json: { is_admin: true } });
    if (path === 'aliases') {
      if (route.request().method() === 'GET') return route.fulfill({ json: { items: aliases, has_more: false } });
      const body = route.request().postDataJSON();
      const names = [body.canonical_name, ...body.aliases].map((name: string) => name.toLocaleLowerCase('tr'));
      if (aliases.some(item => [item.canonical_name, ...item.aliases].some(name => names.includes(name.toLocaleLowerCase('tr'))))) {
        return route.fulfill({ status: 409, json: { detail: 'A name already belongs to another mapping' } });
      }
      const item = { ...body, id: '000000000000000000000003', revision: 1, updated_at: new Date().toISOString() };
      aliases.push(item);
      return route.fulfill({ json: item });
    }
    if (path.startsWith('aliases/')) {
      const body = route.request().postDataJSON();
      const current = aliases.find(item => item.id === path.split('/')[1]);
      if (!current) return route.fulfill({ status: 404, json: { detail: 'Mapping not found' } });
      if (current.revision !== body.revision) return route.fulfill({ status: 409, json: { detail: 'Mapping changed' } });
      if (path.endsWith('/delete')) {
        aliases = aliases.filter(item => item.id !== current.id);
        return route.fulfill({ json: { deleted: true } });
      }
      Object.assign(current, body, { revision: current.revision + 1, updated_at: new Date().toISOString() });
      return route.fulfill({ json: current });
    }
    if (path === 'noise-terms') {
      if (route.request().method() === 'GET') return route.fulfill({ json: { items: noiseTerms, has_more: false } });
      const body = route.request().postDataJSON();
      const item = { phrase: body.phrase, id: '000000000000000000000004', revision: 1, updated_at: new Date().toISOString() };
      noiseTerms.push(item);
      return route.fulfill({ json: item });
    }
    if (path.startsWith('noise-terms/')) {
      const body = route.request().postDataJSON();
      const current = noiseTerms.find(item => item.id === path.split('/')[1]);
      if (!current) return route.fulfill({ status: 404, json: { detail: 'Phrase not found' } });
      if (current.revision !== body.revision) return route.fulfill({ status: 409, json: { detail: 'Phrase changed' } });
      if (path.endsWith('/delete')) {
        noiseTerms = noiseTerms.filter(item => item.id !== current.id);
        return route.fulfill({ json: { deleted: true } });
      }
      Object.assign(current, { phrase: body.phrase, revision: current.revision + 1, updated_at: new Date().toISOString() });
      return route.fulfill({ json: current });
    }
    if (path.startsWith('editor/')) {
      const published = path === `editor/${tweetId}` ? fields : null;
      return route.fulfill({ json: { tweet_id: path.slice(7), published, contribution: null, is_trending: trending } });
    }
    if (path.startsWith('trending/')) {
      trending = route.request().postDataJSON().trending;
      calls.push(`trending:${trending}`);
      return route.fulfill({ json: { tweet_id: path.slice(9), trending } });
    }
    if (path === 'vocabulary') {
      const query = (url.searchParams.get('q') ?? '').toLocaleLowerCase('tr');
      return route.fulfill({ json: { values: vocabulary.filter(item => item.toLocaleLowerCase('tr').startsWith(query)) } });
    }
    if (path === 'suggestions') {
      calls.push('suggestions');
      return route.fulfill({ json: {
        values: { tags: ['Komik', 'Kızgın'], people: ['Kemal Sunal'], program: ['Hababam Sınıfı'], music: [], animal: [], sport: [], art: [] },
        available: true, sources: 3,
      } });
    }
    if (path === 'resolve') return route.fulfill({ json: { tweet_id: tweetId } });
    if (path.startsWith('drafts/') || path.endsWith('/submit')) {
      const body = route.request().postDataJSON();
      const saving = path.startsWith('drafts/');
      calls.push(saving ? 'save' : 'publish');
      if (saving) { draft = body.fields; savedFields = body.fields; }
      const stamp = new Date().toISOString();
      return route.fulfill({ json: {
        id: 'controlled-contribution', tweet_id: newTweetId, fields: draft,
        status: saving ? 'draft' : 'approved', revision: (body.revision ?? 0) + 1,
        created_at: stamp, updated_at: stamp, author_uid: 'controlled-annotation-admin', base_fields: null,
      } });
    }
    if (path === 'catalog') {
      const current = Number(url.searchParams.get('page') ?? 1);
      const query = url.searchParams.get('q');
      const total = query ? 1 : 25;
      const count = query ? 1 : current === 1 ? 20 : 5;
      return route.fulfill({ json: {
        items: Array.from({ length: count }, (_, index) => ({
          id: String((current - 1) * 20 + index),
          tweet_id: index === 0 ? tweetId : String(BigInt("1942141071560937900") + BigInt(index)),
          fields: { ...fields, title: query ? 'Search result annotation' : `Annotation ${(current - 1) * 20 + index + 1}` },
          tweet_state: index === 1 ? 'deleted' : index === 2 ? 'missing' : 'active',
          updated_at: null,
          inserted_at: 1793275200,
        })),
        total, page: current, page_size: 20, total_pages: query ? 1 : 2, has_more: !query && current === 1,
      } });
    }
    return route.fulfill({ status: 500, json: { detail: `Unexpected controlled request: ${path}` } });
  });
}

async function login(page: Page, destination: string) {
  await page.goto(`/login?next=${encodeURIComponent(destination)}`);
  await expect(page.locator('form button[type="submit"]')).toBeEnabled();
  await page.locator('input[name="email"]').fill('annotation-test@example.test');
  await page.locator('input[name="password"]').fill('synthetic-password');
  await page.locator('form button[type="submit"]').click();
  await expect(page).toHaveURL(url => url.pathname === destination);
}

test('editor is centered, prefilled and responsive with context in the same form', async ({ page }) => {
  await prepare(page);
  await login(page, `/annotate/${tweetId}`);
  await expect(page.getByRole('heading', { name: /Etiketlemeyi düzenle|Edit annotation/ })).toBeVisible();
  await expect(page.locator('iframe[title="Controlled tweet preview"]')).toBeVisible();
  await expect(page.getByLabel(/Başlık|Title/, { exact: false })).toHaveValue(fields.title);
  await expect(page.getByLabel(/Videoda söylenenler|Spoken words/)).toHaveValue(fields.content);
  const trending = page.getByRole('checkbox', { name: /Yükselenlerde göster|Show in trending/i });
  await expect(trending).not.toBeChecked();
  await trending.click();
  await expect(trending).toBeChecked();
  expect(calls).toContain('trending:true');
  await expect(page.locator('details')).toHaveCount(0);
  const main = page.getByRole('region', { name: /Temel bilgiler|Main information/ });
  await expect(main.getByRole('button', { name: /: Example show$/ })).toBeVisible();
  await expect(main.getByRole('button', { name: /: Example song$/ })).toBeVisible();
  for (const [width, height] of [[1600, 1000], [1366, 768], [1000, 1000], [390, 844]]) {
    await page.setViewportSize({ width, height });
    const metrics = await page.evaluate(() => {
      const workspace = document.querySelector('main > div')!.getBoundingClientRect();
      return {
        left: workspace.left, right: innerWidth - workspace.right,
        overflow: document.documentElement.scrollWidth > innerWidth,
      };
    });
    expect(metrics.overflow).toBe(false);
    expect(Math.abs(metrics.left - metrics.right)).toBeLessThan(3);
    if (width >= 1366) {
      const preview = await page.locator('iframe[title="Controlled tweet preview"]').boundingBox();
      const mainBox = await main.boundingBox();
      const publish = await page.getByRole('button', { name: /^(Yayınla|Publish)$/ }).boundingBox();
      expect(preview!.x + preview!.width).toBeLessThanOrEqual(mainBox!.x);
      expect(publish!.y + publish!.height).toBeLessThan(height);
      expect(mainBox!.y).toBeLessThan(height / 3);
    }
  }
});

test('editor retries an X preview after the script fails', async ({ page }) => {
  await prepare(page);
  let requests = 0;
  await page.route('https://platform.twitter.com/widgets.js', route => {
    requests += 1;
    if (requests === 1) return route.abort();
    return route.fulfill({
      contentType: 'application/javascript',
      body: `window.twttr = { widgets: { createTweet: async (id, element) => {
        const frame = document.createElement('iframe'); frame.title = 'Retried tweet preview';
        element.appendChild(frame); return frame;
      } } };`,
    });
  });
  await login(page, `/annotate/${tweetId}`);
  await expect(page.getByText(/Tweet önizlemesi yüklenemedi|tweet preview could not be loaded/)).toBeVisible();
  await page.getByRole('button', { name: /Önizlemeyi yeniden yükle|Reload preview/ }).click();
  await expect(page.locator('iframe[title="Retried tweet preview"]')).toBeVisible();
  expect(requests).toBe(2);
});

test('keyboard-first flow: validation, chips, suggestions, shortcuts and next tweet', async ({ page }) => {
  await prepare(page);
  await page.setViewportSize({ width: 1366, height: 768 });
  await login(page, `/annotate/${newTweetId}`);
  const title = page.locator('[data-field="title"]');
  const tags = page.locator('[data-field="tags"]');
  await expect(title).toBeFocused();
  await page.keyboard.press('Control+Enter');
  await expect(page.getByRole('alert').filter({ hasText: /başlık yaz|enter a title/ })).toBeVisible();
  await expect(title).toHaveAttribute('aria-invalid', 'true');
  expect(calls).not.toContain('publish');
  await title.fill('Şaşkın kedi');
  await expect(title).not.toHaveAttribute('aria-invalid', 'true');

  await page.keyboard.press('Alt+Digit3');
  await expect(tags).toBeFocused();
  await tags.pressSequentially('kız');
  await expect(page.getByRole('option', { name: 'Kızgın' })).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: /: Kızgın$/ })).toBeVisible();
  await expect(tags).toHaveValue('');
  await tags.pressSequentially('yeni etiket,');
  await expect(page.getByRole('button', { name: /: yeni etiket$/ })).toBeVisible();
  await page.keyboard.press('Backspace');
  await expect(page.getByRole('button', { name: /: yeni etiket$/ })).toHaveCount(0);

  const suggestions = page.getByRole('region', { name: /Benzer videolardan|Suggestions from similar/ });
  await expect(suggestions.getByRole('button', { name: 'Kemal Sunal' })).toBeVisible();
  await expect(suggestions.getByRole('button', { name: 'Kızgın' })).toHaveCount(0);
  await suggestions.getByRole('button', { name: 'Kemal Sunal' }).click();
  await expect(page.getByRole('button', { name: /: Kemal Sunal$/ })).toBeVisible();
  await suggestions.getByRole('button', { name: 'Hababam Sınıfı' }).click();
  await expect(page.getByRole('button', { name: /: Hababam Sınıfı$/ })).toBeVisible();

  await page.keyboard.press('Control+s');
  await expect.poll(() => calls.includes('save')).toBe(true);
  await page.keyboard.press('Control+Enter');
  await expect.poll(() => calls.includes('publish')).toBe(true);
  const next = page.getByRole('textbox', { name: /Sonraki tweet|Next tweet/ });
  await expect(next).toBeFocused();
  await expect(page.getByText(/Sonraki tweet linkini yapıştırabilirsin|paste the next tweet link/)).toBeVisible();
  await next.fill(`https://x.com/someone/status/${tweetId}`);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(new RegExp(`/annotate/${tweetId}$`));
  await expect(page.locator('[data-field="title"]')).toHaveValue(fields.title);
});

test('multi-value context fields accept free text and save as lists', async ({ page }) => {
  await prepare(page);
  await login(page, `/annotate/${newTweetId}`);
  await page.locator('[data-field="title"]').fill('Multi-value test');
  const animal = page.locator('[data-field="animal"]');
  await animal.fill('Cat');
  await animal.press('Enter');
  await animal.fill('Dog');
  await animal.press(',');
  const program = page.locator('[data-field="program"]');
  await program.fill('First show');
  await program.press('Enter');
  await program.fill('Second show');
  await program.press('Enter');
  const art = page.locator('[data-field="art"]');
  await art.fill('Painting');
  await art.press('Enter');
  const music = page.locator('[data-field="music"]');
  await music.fill('First song');
  await music.press('Enter');
  await music.fill('Second song');
  await music.press(',');
  const sport = page.locator('[data-field="sport"]');
  await sport.fill('Football');
  await sport.press('Enter');
  await sport.fill('Tennis');
  await sport.press('Enter');
  await page.keyboard.press('Control+s');
  await expect.poll(() => savedFields?.animal).toEqual(['Cat', 'Dog']);
  expect(savedFields?.program).toEqual(['First show', 'Second show']);
  expect(savedFields?.art).toEqual(['Painting']);
  expect(savedFields?.music).toEqual(['First song', 'Second song']);
  expect(savedFields?.sport).toEqual(['Football', 'Tennis']);
  await page.keyboard.press('Control+Enter');
  await expect.poll(() => calls.includes('publish')).toBe(true);
});

test('name lookup administration creates, edits, preserves conflicted input and deletes mappings', async ({ page }) => {
  await prepare(page);
  await login(page, '/admin/aliases');
  const canonical = page.getByLabel(/Ana ad|Canonical name/, { exact: true });
  const names = page.getByLabel(/Diğer adlar|Other names/, { exact: true });
  await canonical.fill('Seyfi Dursunoğlu');
  await names.fill('Huysuz Virjin');
  const save = page.getByRole('button', { name: /Eşleştirmeyi kaydet|Save mapping/, exact: true });
  await save.click();
  const item = page.locator('article');
  await expect(item).toContainText('Seyfi Dursunoğlu');
  await expect(item).toContainText('Huysuz Virjin');
  await item.getByRole('button', { name: /Düzenle|Edit/, exact: true }).click();
  await names.fill('Huysuz Virjin\nAnother stage name');
  await save.click();
  await expect(item).toContainText('Another stage name');
  await item.getByRole('button', { name: /Düzenle|Edit/, exact: true }).click();
  await names.fill('Huysuz Virjin\nLocal unsaved name');
  await page.route('**/api/annotations/aliases/000000000000000000000003', route =>
    route.fulfill({ status: 409, json: { detail: 'Mapping changed; reload before saving' } }), { times: 1 });
  await save.click();
  await expect(page.getByRole('alert').filter({ hasText: 'Mapping changed' })).toBeVisible();
  await expect(names).toHaveValue('Huysuz Virjin\nLocal unsaved name');
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: /Düzenlemeyi iptal et|Cancel editing/ }).click();
  page.once('dialog', dialog => dialog.accept());
  await item.getByRole('button', { name: /Sil|Delete/, exact: true }).click();
  await expect(item).toHaveCount(0);
  await expect(page.getByText(/İsim eşleştirmesi bulunamadı|No name mappings found/)).toBeVisible();
});

test('search filler phrase administration creates, edits and deletes phrases', async ({ page }) => {
  await prepare(page);
  await login(page, '/admin/noise-terms');
  const phrase = page.getByLabel(/^(İfade|Phrase)$/);
  const save = page.getByRole('button', { name: /İfadeyi kaydet|Save phrase/, exact: true });
  await phrase.fill('bulur musun');
  await save.click();
  const item = page.locator('article');
  await expect(item).toContainText('bulur musun');
  await item.getByRole('button', { name: /Düzenle|Edit/, exact: true }).click();
  await expect(phrase).toHaveValue('bulur musun');
  await phrase.fill('bulabilir misin');
  await save.click();
  await expect(item).toContainText('bulabilir misin');
  page.once('dialog', dialog => dialog.accept());
  await item.getByRole('button', { name: /Sil|Delete/, exact: true }).click();
  await expect(item).toHaveCount(0);
  await expect(page.getByText(/İfade bulunamadı|No phrases found/)).toBeVisible();
});

test('name lookup reload clears an earlier error when the language changes', async ({ page }) => {
  await prepare(page);
  await page.route(/\/api\/annotations\/aliases(?:\?|$)/, route =>
    route.fulfill({ status: 503, json: { detail: 'Alias lookup temporarily unavailable' } }), { times: 1 });
  await login(page, '/admin/aliases');
  const error = page.getByRole('alert').filter({ hasText: 'Alias lookup temporarily unavailable' });
  await expect(error).toBeVisible();
  await page.getByRole('button', { name: /^(Dil|Language):/ }).click();
  await page.getByRole('menuitem', { name: /English/ }).click();
  await expect(page.getByText('No name mappings found.', { exact: true })).toBeVisible();
  await expect(error).toHaveCount(0);
});

test('catalog retains URL pagination and search, and embeds only the selected tweet', async ({ page }) => {
  await prepare(page);
  let scriptRequests = 0;
  page.on('request', request => {
    if (request.url() === 'https://platform.twitter.com/widgets.js') scriptRequests += 1;
  });
  await login(page, '/admin/annotations/catalog');
  await expect(page.locator('article')).toHaveCount(20);
  await expect(page.locator('article').first().getByText(/Eklenme:|Added:/)).toBeVisible();
  await expect(page.locator('article').first()).not.toContainText(/Tarih bilgisi yok|No date available/);
  await expect(page.locator('main iframe')).toHaveCount(0);
  expect(scriptRequests).toBe(0);
  await expect(page.getByText(/Silinmiş tweet|Deleted tweet/, { exact: true })).toBeVisible();
  await expect(page.getByText(/Tweet kaydı eksik|Missing tweet record/, { exact: true })).toBeVisible();
  await page.getByRole('link', { name: /Sonraki|Next/, exact: true }).click();
  await expect(page).toHaveURL(/page=2/);
  await expect(page.locator('article')).toHaveCount(5);
  await page.reload();
  await expect(page.locator('article')).toHaveCount(5);
  await page.getByLabel(/Başlık veya tam tweet ID|Search by title/).fill('example');
  await page.getByRole('button', { name: /Ara|Search/, exact: true }).click();
  await expect(page).toHaveURL(/page=1&q=example/);
  await expect(page.locator('article')).toHaveCount(1);
  await page.getByRole('button', { name: /Önizle|Preview/, exact: true }).click();
  await expect(page.locator('main iframe')).toHaveCount(1);
  expect(scriptRequests).toBe(1);
  await page.locator('article').getByRole('link', { name: /Düzenle|Edit/, exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/annotate/${tweetId}$`));
  await expect(page.getByLabel(/Başlık|Title/, { exact: false })).toHaveValue(fields.title);
  await page.goBack();
  await expect(page).toHaveURL(/page=1&q=example/);
  await expect(page.locator('article')).toHaveCount(1);
});
