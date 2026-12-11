import { readFileSync } from 'node:fs';
import { test, expect, devices } from '@playwright/test';
import { EXAMPLE } from '../src/core/example.mjs';
test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }));
});

const fixture = JSON.parse(readFileSync(new URL('../src/core/sample-result.json', import.meta.url), 'utf8'));

test('first view to fictional example, annotated copy and clear without a network request', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const requests: string[] = [];
  const pageErrors: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('./');
  const title = page.getByRole('heading', { name: 'A second look before you send money.' });
  await expect(title).toBeVisible();
  await expect(page.getByText('Sample mode', { exact: true })).toBeVisible();
  await expect(page.getByText('Free to use. Messages stay on this device.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Enable local AI' })).toBeHidden();
  const metrics = await page.evaluate(() => {
    const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
    return { loadMs: Math.round(nav.loadEventEnd), domContentLoadedMs: Math.round(nav.domContentLoadedEventEnd) };
  });
  console.log(`Cold static navigation on local HTTP: ${JSON.stringify(metrics)}`);
  if (process.env.CAPTURE_SCREENS === '1') await page.screenshot({ path: 'screens/01-landing-desktop.png' });

  const initialRequests = requests.length;
  const input = page.getByRole('textbox', { name: 'Message text', exact: true });
  await page.getByRole('button', { name: 'Try a fictional example' }).click();
  await expect(input).toHaveValue(EXAMPLE);
  await expect(page.getByText('Fictional example', { exact: true })).toBeVisible();
  await expect(page.getByText('4 signs', { exact: true })).toBeVisible();
  await expect(page.locator('.finding.found blockquote')).toHaveText([
    '“It has to be tonight”', '“Keep this between us for now”', '“send $85”', '“don’t call to check”',
  ]);
  await expect(page.getByText(fixture.familyNote, { exact: true })).toBeVisible();
  await expect(page.getByText('These signs cannot tell you if a message is a scam.', { exact: false })).toBeVisible();
  if (process.env.CAPTURE_SCREENS === '1') await page.screenshot({ path: 'screens/02-example-desktop.png', fullPage: true });

  await page.getByRole('button', { name: 'Copy annotated note' }).click();
  await expect(page.getByText('Copied. Paste it into a message to someone you trust.')).toBeVisible();
  const clipboard = await page.evaluate(() => navigator.clipboard.readText());
  expect(clipboard).toContain('Fictional example');
  expect(clipboard).toContain('Avoids a check — “don’t call to check”');
  expect(clipboard).toContain(fixture.familyNote);

  await page.getByRole('button', { name: 'Clear message' }).click();
  await expect(input).toBeEmpty();
  await expect(input).toBeFocused();
  await expect(page.getByRole('heading', { name: 'A note for your family' })).toBeHidden();
  await expect(page.locator('.finding.found')).toHaveCount(0);
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 0]);
  expect(requests.slice(initialRequests)).toEqual([]);
  expect(requests.every((url) => url.startsWith('http://127.0.0.1:45252/grans-inbox/'))).toBe(true);
  expect(pageErrors).toEqual([]);
});

test('personal text uses phrase rules, renders as text and invalidates a stale result when edited', async ({ page }) => {
  await page.goto('./');
  const input = page.getByRole('textbox', { name: 'Message text', exact: true });
  await input.fill('Could you send $46 for the lanterns?');
  await page.getByRole('button', { name: 'Check message' }).click();
  await expect(page.getByText('1 sign', { exact: true })).toBeVisible();
  await expect(page.getByText('“send $46”', { exact: true })).toBeVisible();
  await expect(page.getByText('A note drafted from the phrase rules.')).toBeVisible();
  await input.fill('<strong>Could we meet in the garden?</strong>');
  await expect(page.getByRole('heading', { name: 'A note for your family' })).toBeHidden();
  await page.getByRole('button', { name: 'Check message' }).click();
  await expect(page.getByText('0 signs', { exact: true })).toBeVisible();
  await expect(page.getByText('No signs were found in this check.', { exact: false })).toBeVisible();
  await expect(page.locator('strong')).toHaveCount(0);
  await page.reload();
  await expect(input).toBeEmpty();
});

test('a small touch viewport fits the page and reveals the sample findings', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ ...devices['Pixel 7'], baseURL });
  await context.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }));
  const page = await context.newPage();
  try {
    await page.goto('./');
    const button = page.getByRole('button', { name: 'Try a fictional example' });
    await expect(button).toBeInViewport();
    await button.tap();
    await expect(page.getByRole('heading', { name: 'Signs to look at' })).toBeInViewport();
    await expect(page.getByText('4 signs', { exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      await page.evaluate(() => window.innerWidth),
    );
    if (process.env.CAPTURE_SCREENS === '1') await page.screenshot({ path: 'screens/03-example-mobile.png', fullPage: true });
    await page.getByRole('button', { name: 'Clear message' }).tap();
    await expect(page.getByRole('textbox', { name: 'Message text', exact: true })).toBeEmpty();
  } finally {
    await context.close();
  }
});

test('the built subpath publishes agent discovery documents', async ({ request }) => {
  const llms = await request.get('./llms.txt');
  expect(llms.ok()).toBe(true);
  expect(await llms.text()).toContain('check_message');
  const agent = await request.get('./agent.json');
  expect(agent.ok()).toBe(true);
  expect((await agent.json()).transports.mcp.type).toBe('stdio');
});
