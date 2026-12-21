/* Adopted from remotion-dev/skills: every relative link in the docs is checked,
   so a rename cannot leave a reader with a dead path. External links are not
   fetched; this is about the repo's own furniture. */
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === '.git') continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (name.endsWith('.md')) out.push(p);
  }
  return out;
}

const files = walk(ROOT);
let checked = 0;
const broken = [];
for (const file of files) {
  const text = readFileSync(file, 'utf8');
  for (const m of text.matchAll(/\[[^\]]*]\(([^)]+)\)/g)) {
    const link = m[1].trim().replace(/^<|>$/g, '').split('#')[0];
    if (!link || /^(https?:|mailto:|tel:|data:)/.test(link)) continue;
    checked++;
    if (!existsSync(resolve(dirname(file), link))) broken.push(`${file.replace(ROOT + '/', '')} -> ${link}`);
  }
}
if (broken.length) {
  console.error('✗ broken relative links:');
  for (const b of broken) console.error(`  ${b}`);
  process.exit(1);
}
console.log(`✓ ${checked} relative links in ${files.length} markdown files, all resolve`);
