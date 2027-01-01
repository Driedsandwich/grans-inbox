import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';

const message = 'Could you send $85 for the rehearsal? Only the two of us need know.';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const adapter = { features: new Set(['shader-f16']) };
    Object.defineProperty(navigator, 'gpu', { value: { requestAdapter: async () => adapter } });
  });
});

// Keep the real reviewer and control only the worker's model replies.
async function mockWorker(page: Page, extract: () => Promise<object>) {
  await page.exposeFunction('extract', extract);
  await page.addInitScript(() => {
    type Request = { messages: { content: string }[] };
    type WorkerMessage = { kind: string; uuid: string; content: { request: Request } };
    const model = window as typeof window & { extract: () => Promise<object> };
    class MockWorker {
      onmessage!: (event: MessageEvent) => void;
      async postMessage({ kind, uuid, content }: WorkerMessage) {
        const reply = (kind: string, content: unknown) => this.onmessage(new MessageEvent('message', {
          data: { kind, uuid, content },
        }));
        if (kind === 'reload' || kind === 'resetChat') return reply('return', null);
        if (kind !== 'chatCompletionNonStreaming') return;
        const prompt = content.request.messages[1].content;
        try {
          const answer = prompt.startsWith('Keys:')
            ? await model.extract()
            : { note: 'Could you read this message with me? It asks me to send money.' };
          reply('return', { choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(answer) } }] });
        } catch {
          reply('throw', 'Extraction failed');
        }
      }
    }
    Object.defineProperty(window, 'Worker', { value: MockWorker });
  });
  await page.goto('./');
}

test('rechecking with local AI hides the earlier note and quotes until the new check finishes', async ({ page }) => {
  let finish!: (value: object) => void;
  const pending = new Promise<object>((resolve) => { finish = resolve; });
  await mockWorker(page, () => pending);
  await page.getByRole('textbox', { name: 'Message text', exact: true }).fill(message);
  const check = page.getByRole('button', { name: 'Check message' });
  const copy = page.getByRole('button', { name: 'Copy annotated note' });
  await check.click();
  await expect(copy).toBeVisible();
  await page.getByRole('button', { name: 'Enable local AI' }).click();
  await page.getByText('Local AI ready').waitFor();
  await check.click();
  await expect(page.getByText('Looking for signs on this device…')).toBeVisible();
  await expect(copy).toBeHidden();
  await expect(page.getByRole('textbox', { name: 'Text to copy' })).toBeHidden();
  await expect(page.locator('.finding.found')).toHaveCount(0);
  finish({ secrecy: 'Only the two of us need know' });
  await expect(page.getByText('2 signs found below.')).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Text to copy' })).toHaveValue(/Only the two of us need know/);
  await expect(copy).toBeVisible();
});

test('a failed AI search is disclosed even if the note succeeds', async ({ page }) => {
  await mockWorker(page, async () => { throw new Error('Model unavailable'); });
  await page.getByRole('button', { name: 'Enable local AI' }).click();
  await page.getByText('Local AI ready').waitFor();
  await page.getByRole('textbox', { name: 'Message text', exact: true }).fill(message);
  await page.getByRole('button', { name: 'Check message' }).click();
  await expect(page.getByText('“send $85”')).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Text to copy' })).toHaveValue(/It asks me to send money/);
  await expect(page.locator('#findings-summary')).toContainText('Only common phrases were checked.');
  await expect(page.locator('#announcement')).toContainText('Only common phrases were checked.');
});

test('a worker script that fails to load allows a retry without losing the message', async ({ page }) => {
  await page.route('**/worker-*.js', (route) => route.abort('failed'));
  await page.goto('./');
  const input = page.getByRole('textbox', { name: 'Message text', exact: true });
  await input.fill(message);
  await page.getByRole('button', { name: 'Enable local AI' }).click();
  await expect(page.getByRole('button', { name: 'Retry local AI' })).toBeEnabled();
  await expect(input).toHaveValue(message);
  await page.getByRole('button', { name: 'Check message' }).click();
  await expect(page.getByText('1 sign found below.')).toBeVisible();
});
