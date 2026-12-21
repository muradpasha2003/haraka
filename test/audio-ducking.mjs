/* Proves the ducking, does not assert it.
   A sidechain is supposed to drop the music under the voice and bring it back in
   the gaps. This builds the same bed twice, once with the sidechain and once at
   the same static gain, then measures RMS in a window with voice and a window
   without. Run: node test/audio-ducking.mjs */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildVoiceTrack, VOICE_TRIM_DB, DUCK } from '../src/audio/mix.mjs';

const dir = mkdtempSync(join(tmpdir(), 'haraka-duck-'));
const music = join(dir, 'bed.wav');
const standin = join(dir, 'voice-standin.wav');
const totalMs = 8000;

const ff = (args) => {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(r.stderr);
};

/* A stand-in for speech, not speech: pink noise band-limited to the voice band
   with a syllabic envelope. It stands in the sidechain the way a voice would, so
   the measurement is about the compressor, not about a TTS model. */
ff(['-f', 'lavfi', '-i', 'anoisesrc=d=6:c=pink:a=0.5:s=48000',
  '-af', 'highpass=f=120,lowpass=f=3800,tremolo=f=4.5:d=0.85,volume=0.9,loudnorm=I=-16:TP=-2:LRA=7', '-ac', '1', standin]);
ff(['-f', 'lavfi', '-i', 'aevalsrc=0.10*sin(2*PI*110*t)+0.08*sin(2*PI*164.81*t)+0.06*sin(2*PI*220*t):s=48000:d=8',
  '-ac', '2', music]);

const voiceTrack = join(dir, 'voice.wav');
buildVoiceTrack({ segments: [{ file: standin, startMs: 3000 }], out: voiceTrack, totalMs });

const plain = join(dir, 'bed-plain.wav');
const ducked = join(dir, 'bed-ducked.wav');
ff(['-i', music, '-af', 'volume=0.32,atrim=0:8', plain]);
ff(['-i', music, '-i', voiceTrack, '-filter_complex',
  `[0:a]volume=0.32[bed];[1:a]volume=${VOICE_TRIM_DB}dB[sc];` +
  `[bed][sc]sidechaincompress=threshold=${DUCK.threshold}:ratio=${DUCK.ratio}:attack=${DUCK.attack}:release=${DUCK.release}[ducked]`,
  '-map', '[ducked]', '-t', '8', ducked]);

const rms = (file, from, to) => {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-ss', String(from), '-t', String(to - from), '-i', file,
    '-af', 'astats=metadata=0:reset=0', '-f', 'null', '-'], { encoding: 'utf8' });
  const m = /RMS level dB:\s*(-?[\d.]+)/.exec(r.stderr || '');
  return m ? +m[1] : null;
};

const gap = [1.0, 2.5];
const under = [3.4, 5.0];
const rows = [
  ['gap (no voice)', rms(plain, ...gap), rms(ducked, ...gap)],
  ['under voice', rms(plain, ...under), rms(ducked, ...under)]
];
const drop = rows[1][1] - rows[1][2];
const gapMove = Math.abs(rows[0][1] - rows[0][2]);

console.log('\n  window              static bed   ducked bed   difference');
console.log('  ' + '-'.repeat(60));
for (const [label, a, b] of rows) {
  console.log(`  ${label.padEnd(20)}${String(a).padStart(8)} dB${String(b).padStart(11)} dB${(a - b).toFixed(1).padStart(10)} dB`);
}
console.log('');
if (drop < 5) { console.error(`✗ music only dropped ${drop.toFixed(1)} dB under the voice; the duck is not working\n`); process.exit(1); }
if (gapMove > 1.5) { console.error(`✗ the duck moved the bed by ${gapMove.toFixed(1)} dB in the gap, where nothing is speaking\n`); process.exit(1); }
console.log(`✓ ${drop.toFixed(1)} dB of duck under the voice, ${gapMove.toFixed(1)} dB of movement in the gap.\n`);
