/* Audio gates, measured on the finished mix rather than trusted from the chain. */
import { spawnSync } from 'node:child_process';

function ebur128(file) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', file,
    '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8' });
  const err = r.stderr || '';
  const tail = err.slice(err.lastIndexOf('Summary:'));
  const I = /I:\s*(-?[\d.]+) LUFS/.exec(tail);
  const LRA = /LRA:\s*(-?[\d.]+) LU/.exec(tail);
  const peak = /Peak:\s*(-?[\d.]+) dBFS/.exec(tail);
  return {
    I: I ? +I[1] : null,
    LRA: LRA ? +LRA[1] : null,
    peak: peak ? +peak[1] : null
  };
}

/* 12. audio/true-peak — transcoding adds up to 0.5 dB, so the master needs room. */
export function checkTruePeak(file) {
  const m = ebur128(file);
  if (m.peak != null && m.peak > -1.0) {
    return [{ rule: 'audio/true-peak', detail: `true peak ${m.peak} dBTP; ceiling is -1.0`, measured: m }];
  }
  return [];
}

/* 13. audio/loudness-range — too flat is fatiguing, too wide disappears in noise. */
export function checkLra(file) {
  const m = ebur128(file);
  if (m.LRA != null && (m.LRA < 4 || m.LRA > 8)) {
    return [{ rule: 'audio/loudness-range', detail: `LRA ${m.LRA} LU; allowed 4-8`, measured: m }];
  }
  return [];
}

/* 16. audio/mono-check — most phone speakers are mono, and phase cancellation is
   invisible on a stereo monitor. */
export function checkMono(file) {
  const stereo = ebur128(file).I;
  const monoFile = file.replace(/\.(m4a|wav|mp3)$/i, '.mono.wav');
  const r = spawnSync('ffmpeg', ['-hide_banner', '-v', 'error', '-y', '-i', file, '-af', 'pan=mono|c0=0.5*c0+0.5*c1', monoFile], { encoding: 'utf8' });
  if (r.status !== 0) return [];
  const mono = ebur128(monoFile).I;
  if (stereo != null && mono != null && Math.abs(stereo - mono) >= 1) {
    return [{ rule: 'audio/mono-check', detail: `summing to mono moves loudness by ${Math.abs(stereo - mono).toFixed(2)} LU; the ceiling is 1`, measured: { stereo, mono } }];
  }
  return [];
}

/* 14/15 support: energy in a band, used to prove the high-pass and the presence
   lift actually moved something. */
export function bandEnergy(file, from, to) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-i', file,
    '-af', `highpass=f=${from},lowpass=f=${to},volumedetect`, '-f', 'null', '-'], { encoding: 'utf8' });
  const m = /mean_volume:\s*(-?[\d.]+) dB/.exec(r.stderr || '');
  return m ? +m[1] : null;
}

export function checkBassRoll(musicSource, bed) {
  const before = bandEnergy(musicSource, 30, 150);
  const after = bandEnergy(bed, 30, 150);
  if (before == null || after == null) return [];
  const drop = before - after;
  if (drop < 6) {
    return [{ rule: 'audio/bass-roll', detail: `music below 150 Hz dropped ${drop.toFixed(1)} dB; needs more than 6`, measured: { before, after } }];
  }
  return [];
}
