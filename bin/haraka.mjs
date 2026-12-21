#!/usr/bin/env node
/* haraka — حركة
   Arabic-first motion graphics. One topic in, one correct MP4 out.
   Every command that renders runs the gates first and refuses to write a frame
   while any gate fails. */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { buildHtml, readSpec, timing, duration } from '../src/scene.mjs';
import { SIZES, THEMES } from '../src/themes.mjs';
import { openScene, runGates, renderFrames, encode, resolveChrome } from '../src/render.mjs';
import { checkSpec, checkWriting, checkNumbers, checkAudio, checkMotion, checkHookSelf, checkHookWords, checkBrand, checkCta, checkLength, checkSentences, checkBeatImages } from '../src/gates/index.mjs';
import { checkFrameZero, checkStaticHold, checkTextHold, checkCaptionOnset, probeStrip } from '../src/gates/film.mjs';
import { checkTruePeak, checkLra, checkMono, checkBassRoll } from '../src/gates/audio.mjs';
import { checkPhoneTest, checkVariantSet, checkMetrics } from '../src/gates/release.mjs';
import { synthLine, VOICES, MODEL } from '../src/audio/tts.mjs';
import { pcmToWav } from '../src/audio/wav.mjs';
import { buildVoiceTrack, mixWithMusic, musicOnly, measureLevel } from '../src/audio/mix.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const cmd = args[0];
const flag = (name, def) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true) : def;
};
const specPath = args.find((a) => a.endsWith('.json'));

function fail(violations, title = 'gates failed') {
  console.error(`\n✗ ${title}: ${violations.length} violation(s). No frames written.\n`);
  for (const v of violations) {
    const where = [v.gate, v.rule].filter(Boolean).join(' ');
    console.error(`  ${where}${v.t !== undefined ? ` @${v.t}ms` : ''}${v.el ? ` <${v.el}>` : ''}`);
    if (v.text) console.error(`    text: ${v.text}`);
    if (v.detail) console.error(`    ${v.detail}`);
  }
  console.error('');
  process.exit(1);
}

/* dur: "auto" takes the beat's length from its own voice clip instead of a
   number typed by hand. Motion Canvas solves the same problem with named time
   events dragged in an editor; we do not have an editor, so the clip is the
   authority and the spec stops carrying a number that has to be re-typed every
   time the voice is regenerated. */
function measureMs(file) {
  const r = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], { encoding: 'utf8' });
  const d = parseFloat((r.stdout || '').trim());
  return Number.isFinite(d) ? Math.round(d * 1000) : null;
}

function resolveAutoDurations(spec, specPath) {
  const dir = join(dirname(resolve(specPath)), spec.voice_dir || 'assets/voice');
  const missing = [];
  spec.beats.forEach((b, i) => {
    if (b.dur !== 'auto') return;
    const file = join(dir, `b${i}.wav`);
    const ms = existsSync(file) ? measureMs(file) : null;
    if (ms == null) { missing.push(`b${i}.wav`); return; }
    b.dur = ms + (b.tail ?? 500);
  });
  if (missing.length) throw new Error(`dur: "auto" needs a voice clip; missing ${missing.join(', ')} in ${dir}`);
}

function loadSpec(path) {
  const spec = readSpec(path);
  resolveAutoDurations(spec, path);
  const size = SIZES[spec.size];
  if (!size) throw new Error(`unknown size ${spec.size}`);
  spec._w = size.w;
  spec._h = size.h;
  return spec;
}

async function gatePage(spec) {
  const sv = [...checkSpec(spec),
    ...checkWriting(spec).map((v) => ({ gate: 'writing', ...v })),
    ...checkNumbers(spec).map((v) => ({ gate: 'numbers', ...v })),
    ...checkAudio(spec, specPath).map((v) => ({ gate: 'audio', ...v })),
    ...checkMotion(spec).map((v) => ({ gate: 'motion', ...v })),
    ...checkHookSelf(spec).map((v) => ({ gate: 'writing', ...v })),
    ...checkHookWords(spec).map((v) => ({ gate: 'writing', ...v })),
    ...checkBrand(spec).map((v) => ({ gate: 'writing', ...v })),
    ...checkCta(spec).map((v) => ({ gate: 'writing', ...v })),
    ...checkLength(spec).map((v) => ({ gate: 'writing', ...v })),
    ...checkSentences(spec).map((v) => ({ gate: 'writing', ...v })),
    ...checkBeatImages(spec).map((v) => ({ gate: 'motion', ...v })),
    ...checkTextHold(spec).map((v) => ({ gate: 'motion', ...v })),
    ...checkCaptionOnset(spec, join(dirname(resolve(specPath)), spec.voice_dir || 'assets/voice')).map((v) => ({ gate: 'motion', ...v }))];
  if (sv.length) fail(sv);
  const { browser, page } = await openScene(spec);
  const gv = await runGates(page, spec);
  if (gv.length) { await browser.close(); fail(gv); }
  // pixel gates: measured on a real probe strip, not on the template's intent
  const { frames, fps, ground } = await probeStrip(page, spec, 4);
  const pv = [
    ...checkFrameZero(frames, ground).map((v) => ({ gate: 'motion', ...v })),
    ...checkStaticHold(frames, fps, timing(spec)).map((v) => ({ gate: 'motion', ...v }))
  ];
  if (pv.length) { await browser.close(); fail(pv); }
  return { browser, page };
}

const commands = {
  async doctor() {
    const checks = [];
    const node = process.versions.node;
    checks.push(['node', node, parseInt(node) >= 20]);
    const ff = spawnSync('ffmpeg', ['-version'], { encoding: 'utf8' });
    checks.push(['ffmpeg', (ff.stdout || '').split('\n')[0].slice(0, 40), ff.status === 0]);
    const chrome = resolveChrome();
    checks.push(['chrome', chrome || 'NOT FOUND (set CHROME_PATH)', Boolean(chrome)]);
    for (const f of ['Alexandria-Arabic-400.woff2', 'Alexandria-Latin-400.woff2']) {
      checks.push([`font ${f}`, existsSync(join(ROOT, 'fonts', f)) ? 'present' : 'MISSING', existsSync(join(ROOT, 'fonts', f))]);
    }
    checks.push(['GEMINI_API_KEY', process.env.GEMINI_API_KEY ? 'set' : 'not set (voice only)', true]);
    for (const [k, v, ok] of checks) console.log(`${ok ? '✓' : '✗'} ${k.padEnd(28)} ${v}`);
    if (checks.some((c) => !c[2])) process.exit(1);
  },

  async build() {
    const spec = loadSpec(specPath);
    const { browser } = await gatePage(spec);
    await browser.close();
    const outDir = join(dirname(resolve(specPath)), 'out');
    mkdirSync(outDir, { recursive: true });
    writeFileSync(join(outDir, 'scene.html'), buildHtml(spec));
    console.log(`✓ gates passed · ${duration(spec)}ms · ${spec.size} · ${spec.beats.length} beats`);
    console.log(`  ${join(outDir, 'scene.html')}`);
  },

  async render() {
    const spec = loadSpec(specPath);
    const fps = spec.fps || 30;
    const { browser, page } = await gatePage(spec);
    const outDir = join(dirname(resolve(specPath)), 'out');
    mkdirSync(outDir, { recursive: true });
    const range = flag('frames', null);
    const [from, to] = range && typeof range === 'string' ? range.split(':').map((n) => parseInt(n, 10)) : [0, null];
    const { frames, ms } = await renderFrames({ page, spec, outDir, fps, from, to });
    await browser.close();
    console.log(`✓ ${frames} frames in ${(ms / 1000).toFixed(1)}s · ${duration(spec)}ms · ${spec.size} @${fps}`);
    if (flag('no-encode', false)) { console.log('  frames only (--no-encode); run: haraka encode <spec>'); return; }
    const audioPath = join(outDir, 'audio.m4a');
    const out = join(outDir, `${spec.slug || 'film'}.mp4`);
    encode({ framesDir: join(outDir, 'frames'), fps, out, audio: existsSync(audioPath) ? audioPath : undefined });
    console.log(`  ${out}${existsSync(audioPath) ? ' (+audio)' : ' (silent)'}`);
  },

  async 'release-check'() {
    const spec = loadSpec(specPath);
    const v = [
      ...checkPhoneTest(spec).map((x) => ({ gate: 'release', ...x })),
      ...checkVariantSet(specPath, spec).map((x) => ({ gate: 'release', ...x })),
      ...checkMetrics(specPath).map((x) => ({ gate: 'release', ...x }))
    ];
    if (v.length) fail(v, 'release checks failed');
    console.log('✓ release checks passed: phone test, variant set, four metrics');
  },

  async probe() {
    // pixel gates only: what the frames actually look like, independent of the
    // static rules that may be failing for other reasons
    const spec = loadSpec(specPath);
    const { browser, page } = await openScene(spec);
    const { frames, fps, ground } = await probeStrip(page, spec, 4);
    await browser.close();
    const v = [
      ...checkFrameZero(frames, ground).map((x) => ({ gate: 'motion', ...x })),
      ...checkStaticHold(frames, fps, timing(spec)).map((x) => ({ gate: 'motion', ...x }))
    ];
    if (v.length) fail(v, 'pixel gates failed');
    console.log(`✓ pixel gates passed · ${frames.length} probe frames at ${fps}fps`);
  },

  async encode() {
    const spec = loadSpec(specPath);
    const fps = spec.fps || 30;
    const outDir = join(dirname(resolve(specPath)), 'out');
    const audioPath = join(outDir, 'audio.m4a');
    const out = join(outDir, `${spec.slug || 'film'}.mp4`);
    encode({ framesDir: join(outDir, 'frames'), fps, out, audio: existsSync(audioPath) ? audioPath : undefined });
    console.log(`✓ ${out}${existsSync(audioPath) ? ' (+audio)' : ' (silent)'}`);
  },

  async audio() {
    const spec = loadSpec(specPath);
    const outDir = join(dirname(resolve(specPath)), 'out');
    mkdirSync(outDir, { recursive: true });
    const beats = timing(spec);
    const total = duration(spec);
    const voiceDir = join(outDir, 'voice');
    mkdirSync(voiceDir, { recursive: true });
    const voice = flag('voice', spec.voice || 'Sadaltager');
    /* --voice-dir takes one already-rendered file per beat (b0.wav, b1.wav ...).
       Use it to re-mix a film without paying for the same lines twice, and to
       let a person supply the voice. Otherwise every beat with a "say" line is
       synthesised here. */
    const preDir = flag('voice-dir', spec.voice_dir ? join(dirname(resolve(specPath)), spec.voice_dir) : null);
    const segments = [];
    let i = 0;
    for (const b of beats) {
      if (!b.say) { i++; continue; }
      const file = join(voiceDir, `b${i}.wav`);
      if (preDir) {
        const src = join(resolve(String(preDir)), `b${i}.wav`);
        if (!existsSync(src)) throw new Error(`--voice-dir is missing b${i}.wav for beat ${i}`);
        segments.push({ file: src, startMs: b.start + 120 });
      } else {
        const pcm = await synthLine(b.say, { voice, model: flag('model', MODEL) });
        writeFileSync(file, pcmToWav(pcm));
        segments.push({ file, startMs: b.start + 120 });
      }
      i++;
    }
    if (!segments.length) throw new Error('no beat has a "say" line; nothing to speak');
    const voiceTrack = buildVoiceTrack({ segments, out: join(outDir, 'voice.wav'), totalMs: total });
    const music = spec.music && existsSync(join(dirname(resolve(specPath)), spec.music))
      ? join(dirname(resolve(specPath)), spec.music) : null;
    const out = join(outDir, 'audio.m4a');
    if (music) mixWithMusic({ voice: voiceTrack, music, out, totalMs: total });
    else musicOnly({ music: voiceTrack, out, totalMs: total, musicGain: 1 });
    const av = [
      ...checkTruePeak(out).map((v) => ({ gate: 'audio', ...v })),
      ...checkLra(out).map((v) => ({ gate: 'audio', ...v })),
      ...checkMono(out).map((v) => ({ gate: 'audio', ...v })),
      ...(music ? checkBassRoll(music, join(outDir, 'bed.wav')).map((v) => ({ gate: 'audio', ...v })) : [])
    ];
    if (av.length) fail(av, 'audio gates failed');
    const lvl = measureLevel(out);
    console.log(`✓ audio · ${segments.length} lines · voice ${voice} · ${music ? 'ducked under music' : 'no music'}`);
    console.log(`  ${out} · mean ${lvl.mean} dB · peak ${lvl.max} dB`);
  },

  async 'voice-test'() {
    const line = readFileSync(join(ROOT, 'voice', 'test-line.txt'), 'utf8').trim();
    const voice = flag('voice', 'Sadaltager');
    const model = flag('model', MODEL);
    const dir = join(ROOT, 'voice', 'samples');
    mkdirSync(dir, { recursive: true });
    const pcm = await synthLine(line, { voice, model });
    // two takes of one model is exactly the comparison we want when a model
    // updates, so the timestamp is part of the name, never an overwrite
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 13);
    const file = join(dir, `${model.replace(/[^a-z0-9.-]+/gi, '_')}__${voice}__${stamp}.wav`);
    writeFileSync(file, pcmToWav(pcm));
    console.log(`✓ sample: ${file}`);
    console.log(`  score it against the champion in voice/leaderboard.json`);
    console.log(`  stub:\n` + JSON.stringify({
      date: new Date().toISOString().slice(0, 10), model, voice,
      sample: file.replace(ROOT + '/', ''),
      scores: { jeem: null, thaa: null, dhal: null, qaf: null, pausing: null, rhythm: null, register: null, latin_term: null },
      total: null, notes: ''
    }, null, 2));
  },

  async new() {
    const slug = args[1];
    const topic = flag('topic');
    if (!slug) throw new Error('usage: haraka new <slug> --topic "..."');
    const dir = join(process.cwd(), 'films', slug);
    mkdirSync(dir, { recursive: true });
    const spec = {
      slug, topic: topic || '', size: '1080x1920', fps: 30, theme: 'midnight',
      numerals: 'arabic-indic', voice: 'Sadaltager', music: 'assets/music.m4a',
      beats: [
        { role: 'hook', template: 'title', dur: 2200, hook: true, text: 'اكتب الهوك هنا — سطر واحد يفهم من غير مقدمة', say: '' },
        { role: 'question', template: 'quote', dur: 2400, text: 'السؤال اللي المشاهد بيسأله في دماغه', say: '' },
        { role: 'example', template: 'list', dur: 3600, heading: 'مثال ملموس', items: ['أول حاجة', 'تاني حاجة', 'تالت حاجة'], say: '' },
        { role: 'example', template: 'counter', dur: 2600, from: 0, to: 375, label: 'رقم حقيقي', say: '' },
        { role: 'turn', template: 'title', dur: 2600, text: 'اللفتة — الجملة اللي تعيد تأطير كل اللي فات', say: '' }
      ]
    };
    writeFileSync(join(dir, 'script.json'), JSON.stringify(spec, null, 2));
    console.log(`✓ ${join(dir, 'script.json')}`);
    console.log(`  topic: ${topic || '(none — pass --topic)'}`);
    console.log(`  next: write the five beats (see docs/writing-layer.md), then: haraka render ${join(dir, 'script.json')}`);
  },

  async prove() {
    const { proveAll } = await import('../test/prove-gates.mjs');
    await proveAll();
  }
};

const run = commands[cmd];
if (!run) {
  console.log(`haraka — Arabic-first motion graphics

  haraka doctor                 check node, ffmpeg, chrome, fonts, TTS key
  haraka new <slug> --topic "…" scaffold a film spec
  haraka build <script.json>    run every gate, write scene.html, render nothing
  haraka render <script.json>   gates, then frames, then MP4
  haraka encode <script.json>   encode already-rendered frames into the MP4
  haraka audio <script.json>    Gemini TTS per beat + music ducking -> audio.m4a
  haraka voice-test             generate the fixed test line for the leaderboard
  haraka probe <script.json>    pixel gates only: frame 0, static holds
  haraka release-check <json>   phone test, three variants, four metrics
  haraka prove                  break each rule on purpose and assert the gate fails`);
  process.exit(cmd ? 1 : 0);
}
await run();
