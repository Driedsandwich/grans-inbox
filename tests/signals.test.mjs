import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { mergeSignals, validateNote } from '../src/ai/prompts.mjs';
import { EXAMPLE } from '../src/core/example.mjs';
import { formatCard, MAX_LENGTH, reviewMessage } from '../src/core/signals.mjs';

test('the fictional example marks all four types in source text', () => {
  const { signals } = reviewMessage(EXAMPLE);
  assert.deepEqual(signals.map(({ kind, quote }) => [kind, quote]), [
    ['hurry', 'It has to be tonight'],
    ['secrecy', 'Keep this between us for now'],
    ['money', 'send $85'],
    ['avoid_check', 'don’t call to check'],
  ]);
  for (const { quote, start, end, source } of signals) {
    assert.equal(EXAMPLE.slice(start, end), quote);
    assert.equal(source, 'rules');
  }
});

test('UTF-16 offsets preserve emoji, CRLF and original spelling', () => {
  const message = '🏮 Lantern club\r\nPlease SEND £12.50, thank you.';
  const [signal] = reviewMessage(message).signals;
  assert.equal(signal.quote, 'SEND £12.50');
  assert.equal(signal.start, message.indexOf(signal.quote));
  assert.equal(message.slice(signal.start, signal.end), signal.quote);
});

test('an ordinary invitation yields an empty list and a second-opinion note', () => {
  const { signals, familyNote } = reviewMessage('Can we meet in the garden tomorrow?');
  assert.deepEqual(signals, []);
  assert.match(familyNote, /second opinion/i);
  assert.doesNotMatch(familyNote, /safe|scam/i);
});

test('money and time references without a matching demand stay unmarked', () => {
  const message = 'I found five dollars yesterday. The lamp went out at midnight.';
  assert.deepEqual(reviewMessage(message).signals, []);
});

test('empty, whitespace-only, non-string and oversize messages are rejected', () => {
  for (const invalid of ['', '  \t\n', null, 42, 'a'.repeat(MAX_LENGTH + 1)]) {
    assert.throws(() => reviewMessage(invalid), RangeError);
  }
  assert.deepEqual(reviewMessage('a'.repeat(MAX_LENGTH)).signals, []);
});

test('a family note uses only the observed sign labels and a card includes exact quotes', () => {
  const result = reviewMessage('Could you send $42 for the lanterns?');
  assert.match(result.familyNote, /being asked to send money/);
  assert.doesNotMatch(result.familyNote, /keep it quiet|hurry|skip checking/);
  const card = formatCard(result, true);
  assert.match(card, /Fictional example/);
  assert.ok(card.includes('Money request — “send $42”'));
  assert.match(card, /Let someone you trust read it before you send money/);
});

test('AI cannot add invented quotes or replace existing rule citations', () => {
  const message = 'Only the two of us need know. Could you send $85?';
  const { signals } = reviewMessage(message);
  const merged = mergeSignals(message, {
    secrecy: 'Only the two of us need know',
    hurry: 'Do it now',
    money: 'Could you send $85?',
    avoid_check: 5,
  }, signals);
  assert.deepEqual(merged.map(({ kind, quote, source }) => [kind, quote, source]), [
    ['secrecy', 'Only the two of us need know', 'ai'],
    ['money', 'send $85', 'rules'],
  ]);
});

test('a family note draft with a URL, amount or unsupported guarantee is rejected', () => {
  for (const flagged of ['visit https://example.invalid', 'visit www.example.invalid', 'send $13', 'say it is safe', 'say it is a scam', 'say it is guaranteed']) {
    assert.equal(validateNote({ note: `Could you read this message with me? It asks me to hurry. It asks me to ${flagged}.` }), null);
  }
  assert.equal(validateNote({ note: 'Could you read this message with me? I want a second opinion.' }), 'Could you read this message with me? I want a second opinion.');
});

test('the family note validator accepts the GPU example with two request sentences', () => {
  const note = 'Could you read this message with me? It asks me to decide quickly and keep the request between us. It asks me to send money and keep the request private.';
  assert.equal(validateNote({ note }), note);
  assert.equal(validateNote({ note: 'Could you read this message with me? It asks me to hurry. Send money now.' }), null);
});

test('the checked-in sample fixture is pinned to the official CPU checkpoint', async () => {
  const fixture = JSON.parse(await readFile(new URL('../src/core/sample-result.json', import.meta.url), 'utf8'));
  assert.equal(fixture.checkpoint, 'Qwen/Qwen3-0.6B');
  assert.equal(fixture.cpuWeights, 'Qwen/Qwen3-0.6B-GGUF:Q8_0');
  assert.match(fixture.cpuWeightsSha256, /^[a-f0-9]{64}$/);
  assert.equal(validateNote({ note: fixture.familyNote }), fixture.familyNote);
});

test('the CLI matches the module and rejects bad input on stderr', () => {
  const args = [new URL('../tools/check.mjs', import.meta.url).pathname];
  const run = spawnSync(process.execPath, args, { input: EXAMPLE + '\n', encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  assert.deepEqual(JSON.parse(run.stdout), reviewMessage(EXAMPLE));
  const bad = spawnSync(process.execPath, args, { input: '\n', encoding: 'utf8' });
  assert.equal(bad.status, 1);
  assert.equal(bad.stdout, '');
  assert.match(bad.stderr, /Enter 1 to 1800 characters/);
});

test('the MCP stdio client can discover and call the shared tool', async () => {
  const client = new Client({ name: 'grans-inbox-test', version: '1.0.0' });
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [new URL('../tools/mcp.mjs', import.meta.url).pathname],
    stderr: 'pipe',
  });
  try {
    await client.connect(transport);
    const { tools } = await client.listTools();
    assert.deepEqual(tools.map(({ name }) => name), ['check_message']);
    const result = await client.callTool({ name: 'check_message', arguments: { message: EXAMPLE } });
    assert.deepEqual(result.structuredContent, reviewMessage(EXAMPLE));
    const invalid = await client.callTool({ name: 'check_message', arguments: { message: ' ' } });
    assert.equal(invalid.isError, true);
  } finally {
    await client.close();
  }
});
