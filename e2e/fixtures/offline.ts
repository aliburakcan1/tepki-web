import { test as base, type BrowserContext } from '@playwright/test';

export async function blockExternalRequests(context: BrowserContext) {
  if (process.env.E2E_OFFLINE !== '1') return;

  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) {
      await route.fallback();
    } else {
      await route.abort('blockedbyclient');
    }
  });
}

export const test = base.extend({
  context: async ({ context }, runWithContext) => {
    await blockExternalRequests(context);
    await runWithContext(context);
  },
});

export { expect } from '@playwright/test';
export type { Page } from '@playwright/test';
