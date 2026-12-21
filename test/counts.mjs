/* A number typed by hand is eventually wrong. This test runs the gate-breakage
   suite, counts what it actually enforced, and refuses a README that says
   anything else. It also refuses a rule the README never mentions. */
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const run = spawnSync('node', ['bin/haraka.mjs', 'prove'], { cwd: ROOT, encoding: 'utf8' });
const out = `${run.stdout}${run.stderr}`;
if (run.status !== 0) {
  console.error(out);
  console.error('✗ prove failed; the counts below cannot be trusted');
  process.exit(1);
}

const total = /✓ (\d+) rules, all fired/.exec(out);
if (!total) { console.error('✗ could not read the rule count from prove'); process.exit(1); }
const enforced = Number(total[1]);
const rules = [...out.matchAll(/^ {2}([a-z][a-z0-9-]*\/[a-z0-9-]+|[a-z][a-z0-9-]+) {2,}/gm)].map((m) => m[1]);
const unique = [...new Set(rules)];

const readme = readFileSync(join(ROOT, 'README.md'), 'utf8');
const problems = [];

// every rule the gates section names, counted from the page itself
const section = readme.slice(readme.indexOf('## The gates'), readme.indexOf('## Audio'));
// rule names are the first cell of a table row; prose mentions of `rtl` or
// `letter-spacing` are not rules
const named = [...new Set([...section.matchAll(/^\| `([a-z][a-z0-9-]*(?:\/[a-z0-9-]+)?)` \|/gm)].map((m) => m[1]))];

const statedTotal = /(\d+) rules in total/.exec(readme);
if (!statedTotal) problems.push('README states no total rule count');
else if (Number(statedTotal[1]) !== named.length) {
  problems.push(`README says ${statedTotal[1]} rules in total but lists ${named.length}`);
}

const statedProven = /breaks (\d+) of them/.exec(readme);
if (!statedProven) problems.push('README states no proven-case count');
else if (Number(statedProven[1]) !== enforced) {
  problems.push(`README says prove breaks ${statedProven[1]}, prove runs ${enforced}`);
}

const missing = unique.filter((r) => !readme.includes(r));
if (missing.length) problems.push(`README never mentions: ${missing.join(', ')}`);

const caseCount = /(\d+)\s+gate-breakage cases/.exec(readme);
if (caseCount && Number(caseCount[1]) !== enforced) {
  problems.push(`README says ${caseCount[1]} gate-breakage cases, prove runs ${enforced}`);
}

if (problems.length) {
  console.error('✗ README and build disagree:');
  for (const p of problems) console.error(`  ${p}`);
  process.exit(1);
}
console.log(`✓ README matches the build: ${named.length} rules listed, ${enforced} of them proven by breaking`);
