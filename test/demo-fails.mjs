/* The demo is the fixture, not the model film. It is a real 29 second cut that
   passed every gate we had on the night it shipped, and it is kept in the repo
   precisely because it now fails the gates we built after watching it. So CI
   asserts that the build refuses it, and that it refuses it for the reasons we
   documented. A demo that quietly started passing would mean a gate went soft. */
import { spawnSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const r = spawnSync('node', ['bin/haraka.mjs', 'build', 'examples/demo/script.json'], { cwd: ROOT, encoding: 'utf8' });
const out = `${r.stdout}${r.stderr}`;

if (r.status === 0) {
  console.error('✗ the demo passed the build; it is a known-bad film and should fail');
  process.exit(1);
}

const expected = [
  'motion/beat-has-image',
  'writing/cta-spoken',
  'motion/caption-onset',
  'writing/sentence-length',
  'motion/text-hold'
];
const missing = expected.filter((rule) => !out.includes(rule));
if (missing.length) {
  console.error(`✗ the build refused the demo, but not for ${missing.join(', ')}`);
  console.error(out.split('\n').slice(0, 40).join('\n'));
  process.exit(1);
}
const count = /gates failed: (\d+) violation/.exec(out);
console.log(`✓ the demo fails the build as it should: ${count ? count[1] : '?'} violations, including ${expected.join(', ')}`);
