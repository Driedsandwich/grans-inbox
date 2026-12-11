import { readFile, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const license = await readFile(new URL('LICENSE', root), 'utf8');
const webllm = await readFile(new URL('node_modules/@mlc-ai/web-llm/LICENSE', root), 'utf8');
const loglevel = await readFile(new URL('node_modules/loglevel/LICENSE-MIT', root), 'utf8');
const notices = [
  'Gran’s Inbox project license',
  license,
  '@mlc-ai/web-llm, @mlc-ai/web-runtime, @mlc-ai/web-tokenizers and @mlc-ai/web-xgrammar use Apache-2.0.',
  'WebLLM license text',
  webllm,
  'loglevel license',
  loglevel,
  'Browser model: Qwen/Qwen3-0.6B, Apache-2.0',
  'https://huggingface.co/Qwen/Qwen3-0.6B/blob/main/LICENSE',
];
await writeFile(new URL('dist/THIRD_PARTY_NOTICES.txt', root), notices.join('\n\n'));
