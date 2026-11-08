/**
 * Local-only V2 end-to-end smoke preview. Builds the closed-list package,
 * verifies it, runs one synthetic test message and exits. NO live model,
 * provider API, network, server, persistence or user transcript storage.
 */
import { build, verify } from './package.mjs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const message = process.argv.slice(2).join(' ');
if (!message.trim()) {
  process.stderr.write('Provide a nonempty test message. Use synthetic examples, never private user transcripts.\n');
  process.exitCode=2;
} else {
  const { output } = await build();
  const check = await verify({outputDirectory:output});
  if (!check.valid) throw new Error('Runtime package rejected: '+check.reason);
  const entry = pathToFileURL(join(output,'src/offline-app.mjs')).href;
  const { demonstrateOfflineTurn } = await import(entry);
  const result = demonstrateOfflineTurn(message);
  if(result.wasSentToModel !== false || result.status !== 'SAFETY_UNAVAILABLE')
    throw new Error('Unexpected offline preview result');
  process.stdout.write(JSON.stringify(result,null,2)+'\n');
}
