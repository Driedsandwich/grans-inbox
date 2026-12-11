import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { MAX_LENGTH, reviewMessage, SIGNALS } from '../src/core/signals.mjs';

const server = new McpServer({
  name: 'grans-inbox',
  version: '1.0.0',
}, {
  instructions: 'Checks English text for wording that may put pressure on the reader. Invite a trusted person to review. This tool cannot determine whether a message is a scam.',
});

const signal = z.object({
  kind: z.enum(SIGNALS.map(({ kind }) => kind)),
  quote: z.string(),
  start: z.number().int().nonnegative(),
  end: z.number().int().positive(),
  source: z.literal('rules'),
});

server.registerTool('check_message', {
  title: 'Check wording for signs of pressure',
  description: 'Finds up to four types of pressure with exact quotes and UTF-16 offsets. Returns a plain English family note. Runs using local phrase rules.',
  inputSchema: {
    message: z.string().min(1).max(MAX_LENGTH).refine((text) => text.trim().length > 0, 'Enter message text.'),
  },
  outputSchema: {
    signals: z.array(signal),
    familyNote: z.string(),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
}, ({ message }) => {
  const structuredContent = reviewMessage(message);
  return { structuredContent, content: [{ type: 'text', text: JSON.stringify(structuredContent) }] };
});

await server.connect(new StdioServerTransport());
