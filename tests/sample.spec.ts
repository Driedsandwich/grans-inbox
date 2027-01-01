import { readFileSync } from 'node:fs';
import { test, expect, devices } from '@playwright/test';
import { EXAMPLE } from '../src/core/example.mjs';
test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }));
});

const fixture = JSON.parse(readFileSync(new URL('../src/core/sample-result.json', import.meta.url), 'utf8'));

test('first view to the sample message, annotated copy and clear without a network request', async ({ page, context }) => {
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
  const example = page.getByRole('button', { name: 'Try an example' });
  await expect(example).toHaveAccessibleDescription('Shows a sample message and 4 signs.');
  await example.click();
  await expect(input).toHaveValue(EXAMPLE);
  await expect(input).toHaveAccessibleDescription(/Sample message.*Closing this page clears the message and results/);
  await expect(page.getByText('Sample message', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Signs to look at' })).toBeFocused();
  await expect(page.getByText('4 signs found below.', { exact: true })).toBeInViewport();
  await expect(page.locator('.finding.found blockquote')).toHaveText([
    '“It has to be tonight”', '“Keep this between us for now”', '“send $85”', '“don’t call to check”',
  ]);
  const preview = page.getByRole('textbox', { name: 'Text to copy' });
  await expect(preview).toBeVisible();
  const previewText = await preview.inputValue();
  expect(previewText).toContain(fixture.familyNote);
  expect(previewText).not.toContain(EXAMPLE);
  await expect(page.getByText('These signs cannot tell you if a message is a scam.', { exact: false })).toBeVisible();
  if (process.env.CAPTURE_SCREENS === '1') await page.screenshot({ path: 'screens/02-example-desktop.png', fullPage: true });

  await page.getByRole('link', { name: 'See family note' }).click();
  await expect(page.getByRole('heading', { name: 'A note for your family' })).toBeInViewport();
  const copy = page.getByRole('button', { name: 'Copy annotated note' });
  await expect(copy).toHaveAccessibleDescription('Copies the preview to your clipboard only. The app keeps no saved copy.');
  await copy.click();
  await expect(page.getByText('Copied. Paste it into a message to someone you trust.')).toBeVisible();
  const clipboard = await page.evaluate(() => navigator.clipboard.readText());
  expect(clipboard).toBe(previewText);
  expect(clipboard).toContain('Sample message');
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
  const check = page.getByRole('button', { name: 'Check message' });
  await expect(check).toHaveAccessibleDescription(/You can check your own message now. Sample mode looks for common phrases/);
  await check.click();
  await expect(page.getByText('1 sign found below.', { exact: true })).toBeVisible();
  await expect(page.getByText('“send $46”', { exact: true })).toBeVisible();
  await expect(page.getByText('This note was drafted using the phrase check.')).toBeVisible();
  await input.fill('<strong>Could we meet in the garden?</strong>');
  await expect(page.getByRole('heading', { name: 'A note for your family' })).toBeHidden();
  await page.getByRole('button', { name: 'Check message' }).click();
  await expect(page.getByText('0 signs found. Ask for a second look if you’re unsure.', { exact: true })).toBeVisible();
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
    const button = page.getByRole('button', { name: 'Try an example' });
    await expect(button).toBeInViewport();
    await button.tap();
    await expect(page.getByRole('heading', { name: 'Signs to look at' })).toBeInViewport();
    await expect(page.getByText('4 signs found below.', { exact: true })).toBeInViewport();
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    const preview = page.getByRole('textbox', { name: 'Text to copy' });
    await expect(preview).toBeVisible();
    expect(await preview.evaluate((field) => field.scrollHeight - field.clientHeight)).toBeLessThanOrEqual(1);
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

test('the AI button explains the first download and an unsupported device can still check a message', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL });
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'gpu', { value: { requestAdapter: async () => null } });
  });
  const page = await context.newPage();
  try {
    await page.goto('./');
    const enable = page.getByRole('button', { name: 'Enable local AI' });
    const download = page.getByText('The first download is about 335 MB', { exact: false });
    await expect(download).toBeVisible();
    await expect(enable).toHaveAccessibleDescription(/about 335 MB for the model, plus other files/);
    await enable.click();
    await expect(page.getByText('Sample mode · AI unavailable')).toBeVisible();
    await expect(download).toBeHidden();
    await page.getByRole('textbox', { name: 'Message text', exact: true }).fill('Please send $85.');
    await page.getByRole('button', { name: 'Check message' }).click();
    await expect(page.getByText('1 sign found below.', { exact: true })).toBeVisible();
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

test('finishing the first page load keeps a message already checked, but reloading clears it', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  let releaseImage!: () => void;
  const waiting = new Promise<void>((resolve) => { releaseImage = resolve; });
  await page.route('**/*.webp', async (route) => {
    await waiting;
    await route.continue();
  });
  await page.goto('./', { waitUntil: 'domcontentloaded' });
  const input = page.getByRole('textbox', { name: 'Message text', exact: true });
  const message = 'Please send $37 for the rehearsal today.';
  await input.fill(message);
  await page.getByRole('button', { name: 'Check message' }).click();
  const preview = page.getByRole('textbox', { name: 'Text to copy' });
  await expect(preview).toHaveValue(/send \$37/);
  releaseImage();
  await page.waitForLoadState('load');
  await expect(input).toHaveValue(message);
  await expect(preview).toHaveValue(/send \$37/);

  await page.reload();
  await expect(input).toBeEmpty();
  await expect(preview).toBeHidden();
});
