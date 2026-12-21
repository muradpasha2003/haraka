/* The audio layer the video guides skip entirely.
   Three jobs, in order: place each spoken line at its beat, duck the music under
   it, and normalise the result to a broadcast level so the film is not quiet on
   one platform and clipped on another. */
import { spawnSync } from 'node:child_process';

/* Measured, not a taste call: Gemini TTS clips arrive at exactly 0 dBFS with a
   flat factor of 2.9-9.5, i.e. already limited and partly clipped. Trimming the
   voice by a fixed 1 dB before it meets the music and the normaliser stops the
   limiter artefacts being baked into the mix. Expect this of every TTS model
   until one is measured otherwise. */
export const VOICE_TRIM_DB = -1;

/* Ducking settings, tuned by measurement (test/audio-ducking.mjs), not by ear.
   ratio 8 with a 15ms attack drops the bed about 10 dB under a line and returns
   it inside half a second, which reads as breathing rather than pumping. */
export const DUCK = { threshold: 0.04, ratio: 8, attack: 15, release: 380 };

function run(args) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`ffmpeg failed: ${r.stderr?.slice(-1200)}`);
}

/* segments: [{ file, startMs }] -> one track, each line at its own beat. */
export function buildVoiceTrack({ segments, out, totalMs }) {
  const args = [];
  segments.forEach((s) => args.push('-i', s.file));
  const chains = segments.map((s, i) => `[${i}:a]adelay=${Math.round(s.startMs)}|${Math.round(s.startMs)},aresample=48000,volume=${VOICE_TRIM_DB}dB[v${i}]`);
  const mixIn = segments.map((_, i) => `[v${i}]`).join('');
  // pan duplicates the mono voice into both channels at unity. `-ac 2` would do
  // it too, but it applies ffmpeg's power-preserving matrix and costs 3 dB per
  // channel, which quietly makes the voice quieter than the trim says it is.
  const filter = `${chains.join(';')};${mixIn}amix=inputs=${segments.length}:normalize=0:dropout_transition=0,` +
    `apad,atrim=0:${(totalMs / 1000).toFixed(3)},pan=stereo|c0=c0|c1=c0[out]`;
  args.push('-filter_complex', filter, '-map', '[out]', '-ar', '48000', out);
  run(args);
  return out;
}

/* Music bed under voice with sidechain ducking.
   Without the duck, music at a comfortable level fights the voice; with it, the
   music drops ~9 dB under each line and comes back between lines. */
export function mixWithMusic({ voice, music, out, totalMs, musicGain = 0.32, duck = DUCK }) {
  const dur = (totalMs / 1000).toFixed(3);
  const filter = [
    // phones reproduce nothing useful below ~180 Hz and that energy muddies the
    // mid-range; the 2.5 kHz dip keeps the music out of the consonants
    `[1:a]volume=${musicGain},highpass=f=180,equalizer=f=2500:width_type=h:w=1200:g=-2.5,aloop=loop=-1:size=2e9,atrim=0:${dur},aresample=48000[bed]`,
    // voice: high-pass under the fundamental, +3 dB presence where Arabic
    // consonants live (2-4 kHz). No volume here: buildVoiceTrack already applied
    // the -1 dB trim, and a second one would make it 2 dB while the docs say 1.
    `[0:a]highpass=f=90,equalizer=f=3000:width_type=h:w=1500:g=3,aresample=48000,asplit=2[voice][sc]`,
    `[bed][sc]sidechaincompress=threshold=${duck.threshold}:ratio=${duck.ratio}:attack=${duck.attack}:release=${duck.release}[ducked]`,
    `[ducked][voice]amix=inputs=2:normalize=0:duration=first:dropout_transition=0,` +
      `loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[out]`
  ].join(';');
  run(['-i', voice, '-i', music, '-filter_complex', filter, '-map', '[out]', '-t', dur, '-ac', '2', '-ar', '48000', out]);
  return out;
}

/* Music bed with no voice, still normalised: a silent film is a broken film. */
export function musicOnly({ music, out, totalMs, musicGain = 0.5 }) {
  const dur = (totalMs / 1000).toFixed(3);
  run(['-i', music, '-filter_complex',
    `[0:a]volume=${musicGain},aloop=loop=-1:size=2e9,atrim=0:${dur},loudnorm=I=-16:TP=-1.5:LRA=11[out]`,
    '-map', '[out]', '-t', dur, '-ac', '2', '-ar', '48000', out]);
  return out;
}

export function measureLevel(file) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-i', file, '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' });
  const mean = /mean_volume:\s*(-?[\d.]+) dB/.exec(r.stderr || '');
  const max = /max_volume:\s*(-?[\d.]+) dB/.exec(r.stderr || '');
  return { mean: mean ? +mean[1] : null, max: max ? +max[1] : null };
}
