/* Gates that measure pixels and sound, not intentions.
   A template can pass every static rule and still open on a dark rectangle, so
   these run against a probe strip of real frames and the real audio files. */
import { spawnSync } from 'node:child_process';
import { writeFileSync, mkdtempSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { timing } from '../scene.mjs';
import { TEMPLATES } from '../../templates/index.mjs';

const W = 96, H = 170; // probe resolution: enough for structure, cheap to measure

function gray(pngPath) {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-i', pngPath, '-vf', `scale=${W}:${H}`, '-pix_fmt', 'gray', '-f', 'rawvideo', '-'],
    { maxBuffer: 1 << 26 });
  if (r.status !== 0 || !r.stdout || r.stdout.length !== W * H) return null;
  return r.stdout;
}

function stats(buf) {
  let sum = 0, sum2 = 0;
  for (const v of buf) { sum += v; sum2 += v * v; }
  const mean = sum / buf.length;
  return { mean, std: Math.sqrt(Math.max(0, sum2 / buf.length - mean * mean)) };
}

function diff(a, b) {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]);
  return s / a.length;
}

/* 1. motion/frame-zero — the first frame is the only one a scroller sees.
   The spec's literal test (third-to-third mean difference, pixels off the modal
   colour) passes our own demo, because the background gradient puts half the
   frame off the modal value while nothing is on screen yet. Measured on the
   delivered film: mean 18.1, std 3, thirds differ by 4, 48.5% off modal, and the
   frame is still empty. So the check is a ground-frame diff: render the same
   page with every scene element hidden, and count the pixels frame 0 puts on top
   of that ground. Content is what the film added, not what the gradient did. */
export function checkFrameZero(frames, ground) {
  const f0 = frames[0];
  const msg = 'frame 0 is empty; the first frame is the only one a scroller sees';
  if (!f0) return [{ rule: 'motion/frame-zero', detail: msg }];
  if (ground) {
    let content = 0;
    for (let i = 0; i < f0.length; i++) if (Math.abs(f0[i] - ground[i]) > 8) content++;
    const pct = (content / f0.length) * 100;
    if (pct < 2) {
      const st = stats(f0);
      return [{ rule: 'motion/frame-zero', detail: msg,
        measured: { contentPct: +pct.toFixed(1), mean: +st.mean.toFixed(1), std: +st.std.toFixed(1) } }];
    }
    return [];
  }
  const s = stats(f0);
  const thirds = [[], []];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) thirds[y < H / 2 ? 0 : 1].push(f0[y * W + x]);
  const m0 = thirds[0].reduce((a, b) => a + b, 0) / thirds[0].length;
  const m1 = thirds[1].reduce((a, b) => a + b, 0) / thirds[1].length;
  const modal = new Map();
  for (const v of f0) modal.set(v, (modal.get(v) || 0) + 1);
  const modalShare = Math.max(...modal.values()) / f0.length;
  const offModal = 1 - modalShare;
  if (offModal <= 0.04 && Math.abs(m0 - m1) <= 2 / 255 * 255) {
    return [{ rule: 'motion/frame-zero', detail: 'frame 0 is empty; the first frame is the only one a scroller sees',
      measured: { mean: +s.mean.toFixed(1), std: +s.std.toFixed(1), offModal: +(offModal * 100).toFixed(1) } }];
  }
  if (s.std < 2 && offModal <= 0.04) {
    return [{ rule: 'motion/frame-zero', detail: 'frame 0 is empty; the first frame is the only one a scroller sees',
      measured: { mean: +s.mean.toFixed(1), std: +s.std.toFixed(1), offModal: +(offModal * 100).toFixed(1) } }];
  }
  return [];
}

/* 2. motion/static-hold, split by content type.
   The flat 3s rule came from talking-head short-form and is false for the
   adhkar/du'a lane: two films measured on 2026-12-21 hold one card for 9 to 11
   seconds at 585K and 1.66M views, one of them nothing but حديث شريف on black.
   So a text card may hold as long as its own sentence takes to read twice,
   capped at 6s; anything with a face, footage or a screen recording still has to
   change every 3s. Both halves are measured the same way. */
const WORDS_PER_SECOND = 3.33; // 200 wpm, the slow end of comfortable reading

function wordsIn(beat) {
  const bits = [beat.text || '', beat.sub || '', beat.heading || '', beat.kicker || '', beat.label || '', ...(beat.items || [])];
  return bits.join(' ').replace(/[\u064B-\u0652]/g, '').trim().split(/\s+/).filter(Boolean).length;
}

export function holdLimit(beats, fromMs, toMs) {
  const covering = beats.filter((b) => b.start < toMs && b.start + b.dur > fromMs);
  const media = covering.some((b) => b.image || b.human || b.footage || b.screen_recording);
  if (media) return { limit: 3000, kind: 'media' };
  const words = covering.reduce((a, b) => a + wordsIn(b), 0);
  const readTwice = (2 * words) / WORDS_PER_SECOND * 1000;
  return { limit: Math.min(readTwice, 6000), kind: 'text', words };
}

export function checkStaticHold(frames, fps, beats = []) {
  const out = [];
  const runLen = Math.max(2, Math.ceil(3 * fps));
  let run = 1, start = 0;
  const flagged = new Set();
  for (let i = 1; i < frames.length; i++) {
    const d = diff(frames[i - 1], frames[i]);
    if (d < 0.5) {
      run++;
      const fromMs = Math.round((start / fps) * 1000);
      const toMs = Math.round((i / fps) * 1000);
      const { limit, kind, words } = holdLimit(beats, fromMs, toMs);
      const heldMs = toMs - fromMs;
      if (heldMs > 1000 && (kind === 'media' || (words || 0) >= 2) && heldMs > limit && !flagged.has(fromMs)) {
        flagged.add(fromMs);
        out.push({
          rule: 'motion/static-hold',
          at: fromMs,
          detail: kind === 'media'
            ? `beat holds a static frame for ${heldMs}ms; 3000ms is the ceiling for footage, a face or a screen recording`
            : `text card holds ${heldMs}ms; read-twice limit for ${words} words is ${Math.round(limit)}ms (cap 6000)`,
          measured: { heldMs, limit: Math.round(limit), kind, words }
        });
      }
    } else { run = 1; start = i; }
  }
  return out;
}

/* The caption is the first text the beat puts on screen: it should land with the
   first word of the clip, not at its midpoint. */
export function captionStart(beat, ctx) {
  const tpl = TEMPLATES[beat.template];
  if (!tpl) return null;
  const anim = tpl(beat, ctx).anim || [];
  const text = anim.filter((a) => a && a.sel && /head|q|heading|item-text|label|sub|by/.test(a.sel));
  if (!text.length) return null;
  return Math.min(...text.map((a) => a.start));
}

/* 9. motion/text-hold — a line stays long enough to read and short enough to hold. */
export function checkTextHold(spec) {
  const v = [];
  const beats = timing(spec);
  const ctx = { t: null, size: null, s: null };
  for (const b of beats) {
    const start = captionStart(b, ctx);
    if (start == null) continue;
    const visible = b.dur - start;
    if (visible < 1200 || visible > 3000) {
      v.push({ rule: 'motion/text-hold', beat: b.id || b.template,
        detail: `line ${b.id || b.template} visible for ${Math.round(visible)}ms; allowed 1200-3000` });
    }
  }
  return v;
}

/* 10. motion/caption-onset — measure the voice onset, then require the caption
   to be there within 120ms of it. */
export function voiceOnsetMs(file) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-i', file, '-af', 'silencedetect=noise=-40dB:d=0.05', '-f', 'null', '-'],
    { encoding: 'utf8' });
  const err = r.stderr || '';
  const end = /silence_end:\s*([\d.]+)/.exec(err);
  if (end) return Math.round(parseFloat(end[1]) * 1000);
  const dur = /Duration:\s*(\d+):(\d+):([\d.]+)/.exec(err);
  return 0;
}

export function checkCaptionOnset(spec, voiceDir) {
  const v = [];
  const beats = timing(spec);
  const ctx = { t: null, size: null, s: null };
  beats.forEach((b, i) => {
    if (!b.say) return;
    const file = join(voiceDir, `b${i}.wav`);
    if (!existsSync(file)) return;
    const onset = voiceOnsetMs(file);
    const start = captionStart(b, ctx);
    if (start == null) return;
    const delta = start - onset;
    if (Math.abs(delta) > 120) {
      v.push({ rule: 'motion/caption-onset', beat: b.id || b.template,
        detail: `caption for beat ${i} starts ${Math.round(delta)}ms after the voice; 120ms is the ceiling`,
        measured: { onset, caption: start } });
    }
  });
  return v;
}

/* Probe strip: real frames at a low rate, so the pixel gates measure the film
   rather than the template's intentions. */
export async function probeStrip(page, spec, fps = 4, scale = 0.35) {
  const dir = mkdtempSync(join(tmpdir(), 'haraka-probe-'));
  const total = spec.beats.reduce((a, b) => a + b.dur, 0);
  const n = Math.max(2, Math.round((total / 1000) * fps));
  const groundPath = join(dir, 'ground.png');
  await page.evaluate(() => {
    document.querySelectorAll('.hk-scene').forEach((s) => { s.style.display = 'flex'; });
    document.querySelectorAll('.hk-scene *').forEach((el) => { el.style.visibility = 'hidden'; });
  });
  await page.screenshot({ path: groundPath, type: 'png' });
  const ground = gray(groundPath);
  await page.evaluate(() => {
    document.querySelectorAll('.hk-scene').forEach((s) => { s.style.display = 'none'; });
    document.querySelectorAll('.hk-scene *').forEach((el) => { el.style.visibility = ''; });
  });

  const frames = [];
  for (let i = 0; i < n; i++) {
    const ms = Math.min(total - 1, Math.round((i * 1000) / fps));
    await page.evaluate((t) => window.__haraka.seek(t), ms);
    const p = join(dir, `p${String(i).padStart(4, '0')}.png`);
    await page.screenshot({ path: p, type: 'png', scale: 'css', clip: { x: 0, y: 0, width: spec._w, height: spec._h } });
    const g = gray(p);
    if (g) frames.push(g);
  }
  return { frames, fps, ground };
}
