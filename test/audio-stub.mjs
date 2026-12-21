/* Proves the synthesiser executes, without the network.
   The live Gemini call is the one step of the audio path that has never run:
   there was no key where the repo was built. This stands a stub of the Gemini
   endpoint in front of `haraka audio` - same request shape, same response shape
   with base64 PCM - and then measures the film's audio the way a listener would
   hear it: is there a real WAV, was the voice trimmed once, did the bed duck
   under the line, and does the mix land at broadcast level.

   What it does not prove: that Gemini accepts the request. Only a live key does
   that. Everything on this side of the wire is proven here.

   Run: node test/audio-stub.mjs */
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pcmToWav, wavDurationMs } from '../src/audio/wav.mjs';
import { MODEL, VOICES } from '../src/audio/tts.mjs';
import { mixWithMusic } from '../src/audio/mix.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dir = mkdtempSync(join(tmpdir(), 'haraka-stub-'));
const failures = [];
const notes = [];
const check = (name, ok, detail = '') => {
  if (!ok) failures.push(`${name}${detail ? ` — ${detail}` : ''}`);
  return ok;
};

/* ---- fixtures ---------------------------------------------------------- */

const RATE = 24000;
const LINE_MS = 1400;

/* A stand-in for a spoken line: voiced-band partials (300-3000 Hz) under a
   syllabic envelope. Not speech, but it occupies the band a voice occupies and
   it moves the sidechain the way a voice does, so the duck measurement is about
   the mixer, not about a TTS model. */
function linePcm(seed = 0) {
  const n = Math.round((RATE * LINE_MS) / 1000);
  const buf = Buffer.alloc(n * 2);
  const partials = [320 + seed * 40, 640 + seed * 30, 1290, 2410];
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    const env = 0.55 + 0.45 * Math.abs(Math.sin(2 * Math.PI * 4.5 * t));
    let s = 0;
    partials.forEach((f, k) => { s += (0.42 / (k + 1)) * Math.sin(2 * Math.PI * f * t); });
    const v = Math.max(-1, Math.min(1, s * env * 0.9));
    buf.writeInt16LE(Math.round(v * 32767), i * 2);
  }
  return buf;
}

/* A bed with one strong partial at 110 Hz, so its level can be measured in the
   finished mix without the voice sitting on top of the same band. */
function bedPcm(ms) {
  const n = Math.round((RATE * ms) / 1000);
  const buf = Buffer.alloc(n * 2);
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    const v = 0.10 * Math.sin(2 * Math.PI * 110 * t) + 0.07 * Math.sin(2 * Math.PI * 220 * t);
    buf.writeInt16LE(Math.round(v * 32767), i * 2);
  }
  return buf;
}

const specDir = join(dir, 'film');
mkdirSync(join(specDir, 'assets'), { recursive: true });
writeFileSync(join(specDir, 'assets', 'music.wav'), pcmToWav(bedPcm(9000)));

const SAY = ['سطر أول للاختبار', 'سطر تاني للاختبار'];
const spec = {
  slug: 'stub-film',
  topic: 'اختبار المسار الصوتي',
  size: '1080x1920',
  fps: 30,
  theme: 'midnight',
  numerals: 'arabic-indic',
  voice: 'Zubenelgenubi',
  music: 'assets/music.wav',
  beats: [
    { role: 'hook', template: 'title', dur: 2400, text: 'أول بيت', say: SAY[0] },
    { role: 'question', template: 'quote', dur: 2000, text: 'بيت من غير كلام' },
    { role: 'turn', template: 'title', dur: 3000, text: 'تالت بيت', say: SAY[1] }
  ]
};
const specPath = join(specDir, 'script.json');
writeFileSync(specPath, JSON.stringify(spec, null, 2));

/* ---- the stub endpoint ------------------------------------------------- */

const seen = [];
const server = createServer((req, res) => {
  let body = '';
  req.on('data', (c) => { body += c; });
  req.on('end', () => {
    const url = new URL(req.url, 'http://127.0.0.1');
    let parsed = null;
    try { parsed = JSON.parse(body); } catch { /* recorded as null, asserted below */ }
    seen.push({ method: req.method, path: url.pathname, key: url.searchParams.get('key'), body: parsed });
    const pcm = linePcm(seen.length - 1);
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({
      candidates: [{
        content: { parts: [{ inlineData: { mimeType: 'audio/L16;codec=pcm;rate=24000', data: pcm.toString('base64') } }] }
      }]
    }));
  });
});

await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

/* ---- run the real CLI against it -------------------------------------- */

const child = spawn(process.execPath, [join(ROOT, 'bin', 'haraka.mjs'), 'audio', specPath], {
  cwd: ROOT,
  env: { ...process.env, GEMINI_API_KEY: 'stub-key-not-a-secret', GEMINI_API_BASE: `http://127.0.0.1:${port}` }
});
let out = '';
let err = '';
child.stdout.on('data', (d) => { out += d; });
child.stderr.on('data', (d) => { err += d; });
const code = await new Promise((r) => child.on('close', r));
await new Promise((r) => server.close(r));

console.log('\n  haraka audio, against a local stub of the Gemini endpoint');
console.log('  ' + '-'.repeat(64));
console.log(`  exit ${code}`);
for (const line of out.trim().split('\n')) if (line.trim()) console.log(`  ${line.trim()}`);
if (err.trim()) console.log(`  stderr: ${err.trim().split('\n').slice(-4).join(' | ')}`);

check('the CLI exits 0', code === 0, `exit ${code}`);

/* ---- request shape ---------------------------------------------------- */

const modelPath = `/v1beta/models/${MODEL}:generateContent`;
check('one request per spoken beat', seen.length === SAY.length, `${seen.length} request(s) for ${SAY.length} lines`);
seen.forEach((r, i) => {
  check(`request ${i} is a POST to the model path`, r.method === 'POST' && r.path === modelPath, `${r.method} ${r.path}`);
  check(`request ${i} carries the key as a query parameter`, r.key === 'stub-key-not-a-secret', String(r.key));
  const part = r.body?.contents?.[0]?.parts?.[0]?.text || '';
  check(`request ${i} sends the line itself`, part.includes(SAY[i]), part.slice(-60));
  check(`request ${i} sends the Egyptian-Arabic style prefix`, part.startsWith('اقرأ النص ده بصوت'), part.slice(0, 40));
  check(`request ${i} asks for audio back`,
    r.body?.generationConfig?.responseModalities?.includes('AUDIO'), JSON.stringify(r.body?.generationConfig?.responseModalities));
  check(`request ${i} names the voice from the spec`,
    r.body?.generationConfig?.speechConfig?.voiceConfig?.prebuiltVoiceConfig?.voiceName === spec.voice,
    r.body?.generationConfig?.speechConfig?.voiceConfig?.prebuiltVoiceConfig?.voiceName);
});

/* ---- files the CLI wrote ---------------------------------------------- */

const outDir = join(specDir, 'out');
const voiceDir = join(outDir, 'voice');
const line0 = join(voiceDir, 'b0.wav');
const line2 = join(voiceDir, 'b2.wav');
const voiceWav = join(outDir, 'voice.wav');
const finalM4a = join(outDir, 'audio.m4a');

for (const [label, p] of [['b0.wav', line0], ['b2.wav', line2], ['voice.wav', voiceWav], ['audio.m4a', finalM4a]]) {
  check(`${label} exists`, existsSync(p), p);
}

if (existsSync(line0)) {
  const buf = readFileSync(line0);
  const riff = buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WAVE';
  const rate = buf.readUInt32LE(24);
  const ch = buf.readUInt16LE(22);
  const bits = buf.readUInt16LE(34);
  check('b0.wav is a real WAV container', riff, `${buf.toString('ascii', 0, 12)}`);
  check('b0.wav is 24 kHz mono 16-bit, as Gemini returns it', rate === RATE && ch === 1 && bits === 16, `${rate} Hz ${ch}ch ${bits}bit`);
  const ms = wavDurationMs(buf);
  check('b0.wav holds the PCM the stub returned', Math.abs(ms - LINE_MS) <= 2, `${ms}ms for ${LINE_MS}ms of PCM`);
}

if (existsSync(voiceWav)) {
  const ms = wavDurationMs(readFileSync(voiceWav));
  const total = spec.beats.reduce((a, b) => a + b.dur, 0);
  check('voice.wav spans the whole film', Math.abs(ms - total) <= 40, `${ms}ms for a ${total}ms film`);
}

/* ---- measurements ----------------------------------------------------- */

const ff = (args) => new Promise((res) => {
  const p = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'info', '-y', ...args]);
  let e = '';
  p.stderr.on('data', (d) => { e += d; });
  p.on('close', (c) => res({ code: c, err: e }));
});

const peak = async (file, from = null, to = null) => {
  const seek = from === null ? [] : ['-ss', String(from / 1000), '-t', String((to - from) / 1000)];
  const { err } = await ff([...seek, '-i', file, '-af', 'volumedetect', '-f', 'null', '-']);
  const m = /max_volume:\s*(-?[\d.]+) dB/.exec(err);
  return m ? +m[1] : null;
};
/* windows are milliseconds; ffmpeg wants seconds */
const rms = async (file, from, to, filter) => {
  const { err } = await ff(['-ss', String(from / 1000), '-t', String((to - from) / 1000), '-i', file,
    '-af', `${filter}astats=metadata=0:reset=0`, '-f', 'null', '-']);
  const m = /RMS level dB:\s*(-?[\d.]+)/.exec(err);
  return m ? +m[1] : null;
};
const meanMax = async (file) => {
  const { err } = await ff(['-i', file, '-af', 'volumedetect', '-f', 'null', '-']);
  return {
    mean: /mean_volume:\s*(-?[\d.]+) dB/.exec(err)?.[1],
    max: /max_volume:\s*(-?[\d.]+) dB/.exec(err)?.[1]
  };
};

const voiceWin = [600, 1400];   // inside the first line (starts at beat 0 + 120ms)
const gapWin = [2000, 4200];    // no line is speaking here

const bedPath = join(specDir, 'assets', 'music.wav');
const totalMs = spec.beats.reduce((a, b) => a + b.dur, 0);

/* Net trim, measured in the finished mix rather than on the track.
   The design says the voice is trimmed exactly once, by 1 dB, where
   buildVoiceTrack places it. Absolute levels cannot show this: the normaliser
   pulls any mix back to the same loudness. So this builds the documented mix by
   hand - one trim, literal -1 dB, the same gain structure and the same
   normaliser - and compares the voice-to-bed ratio inside it with the ratio
   inside the mix the shipped code produced. Equal ratios mean one trim. A second
   trim anywhere in the shipped path moves its voice 1 dB and fails here. */
if (existsSync(line0) && existsSync(line2) && existsSync(voiceWav)) {
  const plainTrack = join(dir, 'voice-untrimmed.wav');
  const place = [
    '[0:a]adelay=120|120,aresample=48000[p0]',
    '[1:a]adelay=4520|4520,aresample=48000[p1]',
    '[p0][p1]amix=inputs=2:normalize=0:dropout_transition=0,' +
      `apad,atrim=0:${(totalMs / 1000).toFixed(3)},pan=stereo|c0=c0|c1=c0[out]`
  ].join(';');
  await ff(['-i', line0, '-i', line2, '-filter_complex', place, '-map', '[out]', '-ar', '48000', plainTrack]);

  const dur = (totalMs / 1000).toFixed(3);
  const reference = join(dir, 'mix-one-trim.m4a');
  const refFilter = [
    `[0:a]volume=0.32,aloop=loop=-1:size=2e9,atrim=0:${dur},aresample=48000[bed]`,
    '[1:a]volume=-1dB,aresample=48000,asplit=2[voice][sc]',
    '[bed][sc]sidechaincompress=threshold=0.04:ratio=8:attack=15:release=380[ducked]',
    '[ducked][voice]amix=inputs=2:normalize=0:duration=first:dropout_transition=0,' +
      'loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[out]'
  ].join(';');
  await ff(['-i', bedPath, '-i', plainTrack, '-filter_complex', refFilter, '-map', '[out]',
    '-t', dur, '-ac', '2', '-ar', '48000', reference]);

  const balance = async (file) => {
    const v = await rms(file, ...voiceWin, 'highpass=f=300,lowpass=f=3800,');
    const b = await rms(file, ...gapWin, 'bandpass=f=110:w=30,');
    return v - b;
  };
  const refBalance = await balance(reference);
  const shippedBalance = await balance(finalM4a);
  const drift = shippedBalance - refBalance;
  notes.push(`voice-to-bed: ${refBalance.toFixed(2)} dB in a mix with exactly one 1 dB trim, ` +
    `${shippedBalance.toFixed(2)} dB in the shipped mix (drift ${drift.toFixed(2)} dB)`);
  check('the finished mix trims the voice exactly once, by 1 dB', Math.abs(drift) <= 0.35, `${drift.toFixed(2)} dB of drift`);
}

if (existsSync(finalM4a)) {
  const lv = await meanMax(finalM4a);
  notes.push(`mix level: mean ${lv.mean} dB, peak ${lv.max} dB`);
  check('the mix is not silent and not clipping', lv.max !== undefined && +lv.max <= -1.0 && +lv.mean > -30 && +lv.mean < -6,
    `mean ${lv.mean} dB, peak ${lv.max} dB`);

  /* The bed is a 110 Hz tone and the voice lives at 320 Hz and up, so the bed's
     own level can be read in the finished mix with a narrow band pass. */
  const bedUnder = await rms(finalM4a, ...voiceWin, 'bandpass=f=110:w=30,');
  const bedGap = await rms(finalM4a, ...gapWin, 'bandpass=f=110:w=30,');
  const duck = bedGap - bedUnder;
  notes.push(`bed at 110 Hz: ${bedGap} dB in the gap, ${bedUnder} dB under the line (${duck.toFixed(1)} dB of duck)`);
  check('the music ducks under the spoken line', duck >= 3, `${duck.toFixed(1)} dB`);

  const voiceUnder = await rms(finalM4a, ...voiceWin, 'highpass=f=300,lowpass=f=3800,');
  const voiceGap = await rms(finalM4a, ...gapWin, 'highpass=f=300,lowpass=f=3800,');
  const lift = voiceUnder - voiceGap;
  notes.push(`voice band: ${voiceGap} dB in the gap, ${voiceUnder} dB under the line (${lift.toFixed(1)} dB above the gap)`);
  check('the spoken line is actually there in the mix', lift >= 6, `${lift.toFixed(1)} dB`);
}

/* ---- report ----------------------------------------------------------- */

console.log('');
for (const n of notes) console.log(`  · ${n}`);
console.log('');
if (failures.length) {
  console.error(`✗ audio path: ${failures.length} failure(s)`);
  for (const f of failures) console.error(`  - ${f}`);
  console.error('');
  process.exit(1);
}
console.log(`✓ audio path end to end without the network: ${seen.length} synthesis calls through ${MODEL}, a real WAV, ${VOICES[spec.voice].label}, the trim, the duck, and a broadcast-level mix.`);
console.log(`  (this proves the code, not the API: a live key is still the one step only a real request can prove)\n`);
