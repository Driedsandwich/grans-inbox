// Rebuild the sample from the official GGUF with local CPU inference.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { EXAMPLE } from '../src/core/example.mjs';
import { reviewMessage } from '../src/core/signals.mjs';
import { MODEL_ID, notePrompt, readObject, SEED, validateNote } from '../src/ai/prompts.mjs';

const [llama, model] = process.argv.slice(2);
if (!llama || !model) {
  console.error('Usage: npm run sample:generate -- /path/to/llama-completion /path/to/Qwen3-0.6B-Q8_0.gguf');
  process.exit(2);
}

const expected = '9465e63a22add5354d9bb4b99e90117043c7124007664907259bd16d043bb031';
const hash = createHash('sha256');
for await (const chunk of createReadStream(model)) hash.update(chunk);
if (hash.digest('hex') !== expected) throw new Error('This file is not the pinned official Qwen GGUF.');

const { system, user, schema, maxTokens } = notePrompt(reviewMessage(EXAMPLE).signals);
const prompt = [
  '<|im_start|>system\n', system, '<|im_end|>\n',
  '<|im_start|>user\n', user, '\n/no_think<|im_end|>\n',
  '<|im_start|>assistant\n<think>\n\n</think>\n\n',
].join('');
const raw = execFileSync(llama, [
  '-m', model, '-ngl', '0', '-t', '1', '-c', '1024', '--no-warmup', '-n', String(maxTokens),
  '--seed', String(SEED), '--temp', '0', '--no-conversation', '--no-display-prompt',
  '--json-schema', JSON.stringify(schema), '-p', prompt,
], { encoding: 'utf8', timeout: 240000 });
const familyNote = validateNote(readObject(raw.replace(/\s*\[end of text\]\s*$/, '')));
if (!familyNote) throw new Error('The CPU model did not produce a usable family note.');

const result = {
  checkpoint: 'Qwen/Qwen3-0.6B',
  cpuWeights: 'Qwen/Qwen3-0.6B-GGUF:Q8_0',
  cpuWeightsSha256: expected,
  browserModel: MODEL_ID,
  familyNote,
};
await writeFile(new URL('../src/core/sample-result.json', import.meta.url), `${JSON.stringify(result, null, 2)}\n`);
console.log(familyNote);
