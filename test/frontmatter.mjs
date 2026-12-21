/* A skill that will not parse is not a skill. Every markdown file with a YAML
   frontmatter block is parsed with a real parser, and the keys are printed so a
   failure is obvious in CI rather than at load time in someone's agent. */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { load as yamlLoad } from 'js-yaml';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === '.git') continue;
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) walk(p, out);
    else if (name.endsWith('.md')) out.push(p);
  }
  return out;
}

let failed = 0;
let checked = 0;
for (const file of walk(ROOT)) {
  const raw = readFileSync(file, 'utf8');
  const m = /^---\n([\s\S]*?)\n---\n/.exec(raw);
  if (!m) continue;
  checked++;
  try {
    const data = yamlLoad(m[1]);
    const keys = Object.keys(data || {});
    console.log(`✓ ${file.replace(ROOT + '/', '')} -> ${keys.join(', ')}`);
  } catch (e) {
    failed++;
    console.error(`✗ ${file.replace(ROOT + '/', '')}`);
    console.error(`  ${String(e.message).split('\n')[0]}`);
  }
}
console.log(`\n${checked} frontmatter block(s), ${failed} broken.`);
if (failed) process.exit(1);
