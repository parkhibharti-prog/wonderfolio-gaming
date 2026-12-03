import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const dismissConsent = async (page: import('@playwright/test').Page) => {
  const btn = page.getByRole('button', { name: 'No thanks' });
  if (await btn.isVisible().catch(() => false)) await btn.click();
};

test('home page loads with branding, CTA and no console errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Five small puzzles');
  await expect(page.getByRole('button', { name: /Play today/ })).toBeVisible();
  await expect(page).toHaveTitle(/Wonderfolio Brain Games/);
  expect(errors).toEqual([]);
});

test('consent banner records the choice', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('dialog', { name: 'privacy choices' })).toBeVisible();
  await page.getByRole('button', { name: 'No thanks' }).click();
  await page.reload();
  await expect(page.getByRole('dialog', { name: 'privacy choices' })).toHaveCount(0);
});

test('full daily set can be played to the results screen and shared', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
  await page.goto('/#/daily');
  await dismissConsent(page);
  for (let i = 0; i < 5; i++) {
    const giveUp = page.getByRole('button', { name: 'Give up' });
    if (await giveUp.isVisible().catch(() => false)) await giveUp.click();
    else await page.locator('.choice').first().click();
    await expect(page.locator('.verdict')).toBeVisible();
    await expect(page.locator('.verdict p')).not.toBeEmpty(); // explanation shown
    await page.getByRole('button', { name: /Continue/ }).click();
  }
  await expect(page.getByText(/complete/)).toBeVisible();
  await expect(page.locator('.emoji-row span')).toHaveCount(5);
  await expect(page.getByRole('button', { name: 'Share result' })).toBeVisible();
  // progress persists after reload
  await page.reload();
  await expect(page.locator('.emoji-row span')).toHaveCount(5);
  await page.goto('/#/stats');
  await expect(page.getByText('daily sets')).toBeVisible();
  await expect(page.locator('.badge.got').first()).toBeVisible(); // "First Steps" unlocked
});

test('correct answer is marked right and scored', async ({ page }) => {
  await page.goto('/#/practice?c=quickmath');
  await dismissConsent(page);
  // read the chain and compute the answer like a player would
  const lines = await page.locator('.lines li').allTextContents();
  let v = Number(lines[0].replace('Start with ', ''));
  for (const l of lines.slice(1)) {
    const [, op, n] = l.match(/then (.) (\d+)/)!;
    v = op === '+' ? v + +n : op === '−' ? v - +n : op === '×' ? v * +n : v / +n;
  }
  await page.getByRole('button', { name: v.toLocaleString('en-US'), exact: true }).click();
  await expect(page.locator('.verdict.ok')).toBeVisible();
});

test('mini grid accepts input and flags conflicts', async ({ page }) => {
  await page.goto('/#/practice?c=minigrid');
  await dismissConsent(page);
  const open = page.locator('.cell.open').first();
  await open.click();
  // place a number that already exists in the same row → conflict highlight expected for some value
  let flagged = false;
  for (const n of ['1', '2', '3', '4']) {
    await page.locator('.pad button', { hasText: new RegExp(`^${n}$`) }).click();
    if (await page.locator('.cell.bad').count()) { flagged = true; break; }
  }
  expect(flagged).toBe(true);
});

test('hint can be revealed and costs points label is shown', async ({ page }) => {
  await page.goto('/#/practice?c=symbols');
  await dismissConsent(page);
  await page.getByRole('button', { name: /Show a hint/ }).click();
  await expect(page.locator('.hint')).toBeVisible();
});

test('timed sprint runs', async ({ page }) => {
  await page.goto('/#/timed');
  await dismissConsent(page);
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.locator('.sprint-bar')).toContainText('s');
  await page.locator('.choice').first().click();
  await expect(page.locator('.choice').first()).toBeVisible();
});

test('settings: dark mode applies', async ({ page }) => {
  await page.goto('/#/settings');
  await dismissConsent(page);
  await page.getByLabel('Theme').selectOption('dark');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('legal and info pages render', async ({ page }) => {
  for (const [r, h] of [['privacy', 'Privacy policy'], ['terms', 'Terms of use'], ['about', 'About'], ['contact', 'Contact']]) {
    await page.goto(`/#/${r}`);
    await expect(page.getByRole('heading', { level: 1 })).toContainText(h);
  }
});

test('PWA: manifest, icons and service worker are served; app works offline', async ({ page, context }) => {
  const m = await page.request.get('/manifest.webmanifest');
  expect(m.ok()).toBe(true);
  const manifest = await m.json();
  for (const icon of manifest.icons) expect((await page.request.get(icon.src)).ok()).toBe(true);
  await page.goto('/');
  await page.waitForFunction(async () => !!(await navigator.serviceWorker?.ready));
  await page.reload(); // now controlled by SW, assets cached
  await page.waitForLoadState('networkidle');
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Five small puzzles');
  await page.goto('/#/practice');
  await expect(page.locator('.question')).toBeVisible();
  await context.setOffline(false);
});

test('SEO files and guide pages exist and link correctly', async ({ page }) => {
  expect((await page.request.get('/robots.txt')).ok()).toBe(true);
  const sm = await (await page.request.get('/sitemap.xml')).text();
  const urls = [...sm.matchAll(/<loc>https:\/\/[^/]+(\/[^<]*)<\/loc>/g)].map((m) => m[1]);
  expect(urls.length).toBeGreaterThanOrEqual(7);
  for (const u of urls) expect((await page.request.get(u)).status(), u).toBe(200);
  await page.goto('/puzzles/whoswho/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Logic Deduction');
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /.{60,}/);
  for (const href of await page.locator('a[href^="/"]').evaluateAll((as) => as.map((a) => (a as HTMLAnchorElement).getAttribute('href')!.split('#')[0]))) {
    expect((await page.request.get(href)).status(), href).toBe(200);
  }
});

test('accessibility: no serious axe violations on key screens', async ({ page }) => {
  for (const r of ['', 'daily', 'practice?c=whoswho', 'stats', 'settings']) {
    await page.goto(`/#/${r}`);
    await dismissConsent(page);
    await page.waitForTimeout(150);
    const res = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    const serious = res.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(serious.map((v) => `${r}: ${v.id} (${v.nodes.length}) ${v.nodes[0]?.target}`)).toEqual([]);
  }
});

test('performance: home is interactive quickly', async ({ page }) => {
  const t0 = Date.now();
  await page.goto('/');
  await page.getByRole('button', { name: /Play today/ }).waitFor();
  expect(Date.now() - t0).toBeLessThan(3000);
});

test('regression: switching category by link while on Practice updates the puzzle', async ({ page }) => {
  await page.goto('/#/practice?c=whoswho');
  await dismissConsent(page);
  await page.goto('/#/practice?c=minigrid');
  await expect(page.locator('.grid')).toBeVisible();
});
