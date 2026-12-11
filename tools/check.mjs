import { MAX_LENGTH, reviewMessage } from '../src/core/signals.mjs';

try {
  const args = process.argv.slice(2);
  if (args.length === 1 && args[0] === '--help') {
    console.log('Usage: node tools/check.mjs < message.txt');
  } else {
    if (args.length) throw new Error('Pass plain message text on standard input. Use --help for usage.');
    process.stdin.setEncoding('utf8');
    let message = '';
    for await (const chunk of process.stdin) {
      message += chunk;
      if (message.length > MAX_LENGTH + 2) throw new RangeError(`Enter at most ${MAX_LENGTH} characters.`);
    }
    // Remove the final line break added by shells and keep source offsets intact.
    process.stdout.write(`${JSON.stringify(reviewMessage(message.replace(/\r?\n$/, '')), null, 2)}\n`);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : 'The message could not be checked.');
  process.exitCode = 1;
}
