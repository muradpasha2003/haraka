/* A gate that has never blocked a bad render is not a gate.
   Each rule below is broken on purpose on a real page, and the gate must fire.
   Run: node bin/haraka.mjs prove */
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openScene, runGates } from '../src/render.mjs';
import { AUDIT } from '../src/gates/arabic.mjs';
import { checkWriting, checkNumbers } from '../src/gates/writing.mjs';
import { checkMotion } from '../src/gates/motion.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DEMO = join(ROOT, 'examples/demo/script.json');

const load = () => {
  const spec = JSON.parse(readFileSync(DEMO, 'utf8'));
  spec._w = 1080; spec._h = 1920;
  return spec;
};

const DOM_BREAKS = [
  ['direction', 'computed direction ltr on an Arabic run', `el.style.direction='ltr'`],
  ['negative-letter-spacing', 'letter-spacing -0.02em', `el.style.letterSpacing='-0.02em'`],
  ['line-height', 'line-height 1.1', `el.style.lineHeight='1.1'`],
  ['font-fallback', 'single-family stack, no Latin fallback', `el.style.fontFamily='Alexandria'`],
  ['presentation-forms', 'pre-shaped text (U+FE8F U+FEF1 U+FE95)', `el.textContent=String.fromCharCode(0xFE8F,0xFEF1,0xFE95)`],
  ['numerals', 'Latin digits while the film declares arabic-indic', `el.textContent='375 مشاهدة'`],
  ['fragmentation', 'Arabic split into one span per letter', `el.innerHTML=[...'بيتك'].map(c=>'<span class="hk-word">'+c+'</span>').join('')`]
];

export async function proveAll() {
  const rows = [];
  for (const [rule, what, js] of DOM_BREAKS) {
    const spec = load();
    const { browser, page } = await openScene(spec);
    await page.evaluate((ms) => window.__haraka.seek(ms), 200);
    await page.evaluate((code) => { const el = document.querySelector('.hk-scene .head') || document.querySelector('.hk-scene .q') || document.querySelector('.hk-scene .item-text'); eval(code); }, js);
    const found = await page.evaluate(AUDIT);
    await browser.close();
    rows.push({ gate: 'arabic', rule, what, caught: found.some((f) => f.rule === rule), n: found.length });
  }

  // safe area: the failure our own first render hit
  {
    const spec = load();
    const { browser, page } = await openScene(spec);
    await page.evaluate(() => window.__haraka.seek(300));
    await page.evaluate(() => {
      const el = document.querySelector('.hk-scene .head');
      el.style.fontSize = '300px'; el.style.width = '180%';
    });
    const over = await page.evaluate(() => window.__haraka.auditSafeArea());
    await browser.close();
    rows.push({ gate: 'safe-area', rule: 'safe-area/overflow', what: 'title at 300px wide past the safe box', caught: over.length > 0, n: over.length });
  }

  // writing layer: no browser needed
  const writingCases = [
    ['writing/hook-first', 'hook not first', (s) => { s.beats.reverse(); }],
    ['writing/missing-question', 'no question beat', (s) => { s.beats = s.beats.filter((b) => b.role !== 'question'); }],
    ['writing/turn-last', 'turn moved off the end', (s) => { const t = s.beats.pop(); s.beats.unshift(t); }],
    ['writing/line-length', 'title of 90 characters', (s) => { s.beats[0].text = 'ا'.repeat(90); }]
  ];
  for (const [rule, what, mutate] of writingCases) {
    const spec = JSON.parse(readFileSync(DEMO, 'utf8'));
    mutate(spec);
    const v = checkWriting(spec);
    rows.push({ gate: 'writing', rule, what, caught: v.some((x) => x.rule === rule), n: v.length });
  }

  // numbers: the gate that catches a figure the voice never says
  {
    const spec = JSON.parse(readFileSync(DEMO, 'utf8'));
    spec.beats[4].spoken_digits = '0.048';
    const v = checkNumbers(spec);
    rows.push({ gate: 'numbers', rule: 'writing/number-mismatch', what: 'screen 0.9s, voice says 0.048', caught: v.some((x) => x.rule === 'writing/number-mismatch'), n: v.length });
  }
  {
    const spec = JSON.parse(readFileSync(DEMO, 'utf8'));
    delete spec.beats[4].spoken_digits;
    spec.beats[4].say = 'المشكلة مش في الفيديو، المشكلة في أول تمنية وأربعين جزء من الثانية';
    const v = checkNumbers(spec);
    rows.push({ gate: 'numbers', rule: 'writing/number-unspoken', what: 'screen has a figure, voice has none', caught: v.some((x) => x.rule === 'writing/number-unspoken'), n: v.length });
  }

  // motion: a template that holds still for the first half second
  {
    const spec = load();
    const v = checkMotion(spec, () => [{ sel: '.head', start: 900, dur: 400, from: { opacity: 0 }, to: { opacity: 1 } }]);
    rows.push({ gate: 'motion', rule: 'motion/opening', what: 'first motion at 900ms instead of inside 500ms', caught: v.some((x) => x.rule === 'motion/opening'), n: v.length });
  }

  const pad = (s, n) => String(s).padEnd(n);
  console.log('\n  gate rule'.padEnd(34) + 'broken on purpose'.padEnd(52) + 'result');
  console.log('  ' + '-'.repeat(100));
  let bad = 0;
  for (const r of rows) {
    if (!r.caught) bad++;
    console.log(`  ${pad(r.rule, 32)}${pad(r.what, 52)}${r.caught ? 'BLOCKED (' + r.n + ')' : 'NOT CAUGHT'}`);
  }
  console.log('');
  if (bad) { console.error(`✗ ${bad} rule(s) did not fire. The gate is lying.\n`); process.exit(1); }
  console.log(`✓ ${rows.length} rules, all fired. The gate blocks renders.\n`);
}
