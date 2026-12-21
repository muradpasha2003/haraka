/* Renderer: HTML in, frames out, MP4 out. No real-time playback, no screen
   recorder. Every frame is a seek to an exact millisecond, so a 20s film is
   rendered in seconds and is identical on every run. */
import { chromium } from 'playwright-core';
import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { buildHtml, timing, duration } from './scene.mjs';
import { AUDIT } from './gates/arabic.mjs';

/* Chrome lives in a different place on every image: /usr/bin/google-chrome on a
   developer box, google-chrome-stable or chromium on CI. Resolve it once instead
   of hard-coding one path and discovering the difference in CI. */
const CANDIDATES = [
  process.env.CHROME_PATH,
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/opt/google/chrome/chrome'
].filter(Boolean);

export function resolveChrome() {
  for (const p of CANDIDATES) if (existsSync(p)) return p;
  try {
    const p = chromium.executablePath();
    if (p && existsSync(p)) return p;
  } catch {}
  return null;
}

export function ffmpeg(args, opts = {}) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { encoding: 'utf8', ...opts });
  if (r.status !== 0) throw new Error(`ffmpeg failed (${r.status}): ${r.stderr?.slice(-1200)}`);
  return r;
}

export async function openScene(spec) {
  const html = buildHtml(spec);
  const chrome = resolveChrome();
  if (!chrome) throw new Error('no Chrome found; set CHROME_PATH or install google-chrome / chromium');
  const browser = await chromium.launch({
    executablePath: chrome,
    args: ['--force-color-profile=srgb', '--hide-scrollbars', '--font-render-hinting=none',
      '--disable-lcd-text', '--allow-file-access-from-files', '--disable-dev-shm-usage']
  });
  const page = await browser.newPage({ viewport: { width: spec._w, height: spec._h }, deviceScaleFactor: 1 });
  await page.setContent(html, { waitUntil: 'load' });
  await page.evaluate(() => window.__haraka.ready);
  await page.evaluate(() => document.fonts.ready);
  return { browser, page };
}

/* Both gates run on the live page before a single frame is written. */
export async function runGates(page, spec) {
  const violations = [];
  const seen = new Set();
  const add = (v) => {
    const key = [v.gate, v.rule, v.el, v.text, v.sides ? v.sides.join(',') : ''].join('|');
    if (seen.has(key)) return;
    seen.add(key);
    violations.push(v);
  };

  // Audit the moments a viewer actually sees: the settled part of every beat,
  // plus the first frame. Auditing only the idle page misses every animated state.
  const beats = timing(spec);
  const samples = new Set([0]);
  for (const b of beats) for (const f of [0.15, 0.5, 0.85]) samples.add(Math.round(b.start + b.dur * f));
  samples.add(Math.max(0, duration(spec) - 40));

  for (const t of [...samples].sort((a, b) => a - b)) {
    await page.evaluate((ms) => window.__haraka.seek(ms), t);
    for (const a of await page.evaluate(AUDIT)) add({ gate: 'arabic', ...a });
    for (const o of await page.evaluate(() => window.__haraka.auditSafeArea())) add({ gate: 'safe-area', rule: 'safe-area/overflow', t, ...o });
  }
  await page.evaluate((ms) => window.__haraka.seek(ms), 0);
  return violations;
}

export async function renderFrames({ page, spec, outDir, fps, from = 0, to = null }) {
  const dir = join(outDir, 'frames');
  // only the run that starts at frame 0 clears the directory: a long film can be
  // rendered in chunks when a single call would outlive the caller's patience
  if (from === 0 && existsSync(dir)) rmSync(dir, { recursive: true });
  mkdirSync(dir, { recursive: true });
  const total = duration(spec);
  const frames = to == null ? Math.round((total / 1000) * fps) : Math.min(to, Math.round((total / 1000) * fps));
  const t0 = Date.now();
  for (let i = from; i < frames; i++) {
    const ms = Math.min(total - 1, Math.round((i * 1000) / fps));
    await page.evaluate((t) => window.__haraka.seek(t), ms);
    await page.screenshot({ path: join(dir, `f${String(i).padStart(5, '0')}.png`), type: 'png' });
  }
  return { frames: frames - from, ms: Date.now() - t0, dir };
}

export function encode({ framesDir, fps, out, audio }) {
  const args = ['-framerate', String(fps), '-i', join(framesDir, 'f%05d.png')];
  if (audio) args.push('-i', audio);
  args.push('-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p',
    '-movflags', '+faststart');
  if (audio) args.push('-c:a', 'aac', '-b:a', '192k', '-shortest');
  args.push(out);
  ffmpeg(args);
  return out;
}
