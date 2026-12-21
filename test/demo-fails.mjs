/* The demo is the fixture, not the model film.
   It is a real cut that passed every gate we had on the night it shipped, and it
   now fails the gates built after watching it. CI compares the build's refusal
   against a snapshot in examples/demo/expected-failures.json, in both directions:
   a rule that stops failing means a gate went soft, and a rule that starts
   failing means a gate caught something new. Either way a person has to look. */
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const expected = JSON.parse(readFileSync(join(ROOT, 'examples/demo/expected-failures.json'), 'utf8'));

const r = spawnSync('node', ['bin/haraka.mjs', expected.command, 'examples/demo/script.json'], { cwd: ROOT, encoding: 'utf8' });
const out = `${r.stdout}${r.stderr}`;

if (r.status === 0) {
  console.error('✗ the demo passed the build; it is the known-bad fixture and must fail');
  process.exit(1);
}

// count each rule named on a violation line
const seen = {};
for (const line of out.split('\n')) {
  const m = /^ {2}(?:[a-z-]+ )?([a-z][a-z0-9-]*\/[a-z0-9-]+)/.exec(line);
  if (m) seen[m[1]] = (seen[m[1]] || 0) + 1;
}

const problems = [];
for (const [rule, n] of Object.entries(expected.rules)) {
  if (!seen[rule]) problems.push(`${rule}: expected ${n}, no longer fails (a gate went soft, or the demo changed)`);
  else if (seen[rule] !== n) problems.push(`${rule}: expected ${n}, got ${seen[rule]}`);
}
for (const rule of Object.keys(seen)) {
  if (!(rule in expected.rules)) problems.push(`${rule}: fails now but is not in the snapshot (a gate caught something new)`);
}

if (problems.length) {
  console.error("✗ the demo's failure list no longer matches examples/demo/expected-failures.json:");
  for (const p of problems) console.error(`  ${p}`);
  console.error('\nIf the change is intended, update the snapshot and say in the commit what changed.');
  process.exit(1);
}
const total = Object.values(seen).reduce((a, b) => a + b, 0);
console.log(`✓ the demo fails exactly the ${Object.keys(expected.rules).length} rules in the snapshot (${total} violations)`);
