import { AUDIT } from './arabic.mjs';
import { checkMotion } from './motion.mjs';
import { checkWriting, checkNumbers, checkHookSelf, checkHookWords, checkBrand, checkCta, checkLength, checkSentences, checkBeatImages } from './writing.mjs';

export function checkSpec(spec) {
  const v = [];
  const nums = ['arabic-indic', 'latin'];
  if (!nums.includes(spec.numerals || 'arabic-indic')) v.push({ rule: 'spec/numerals', detail: `numerals must be one of ${nums.join('|')}` });
  if (![24, 25, 30, 50, 60].includes(spec.fps || 30)) v.push({ rule: 'spec/fps', detail: 'fps must be 24, 25, 30, 50 or 60' });
  for (const b of spec.beats || []) {
    if (typeof b.dur !== 'number' || b.dur <= 0) v.push({ rule: 'spec/beat-dur', detail: `beat ${b.id || b.template} has no positive dur` });
  }
  return v;
}

import { existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';

/* A beat with a "say" line promises the viewer a voice. If the audio behind that
   promise is missing, the render used to succeed and the film simply went quiet:
   the one failure a viewer notices immediately and an agent never does. */
export function checkAudio(spec, specPath) {
  const v = [];
  const beats = spec.beats || [];
  const base = dirname(resolve(specPath));
  const dir = resolve(base, spec.voice_dir || 'assets/voice');
  const canSynth = Boolean(process.env.GEMINI_API_KEY);
  let t = 0;
  beats.forEach((b, i) => {
    if (b.say && !canSynth && !existsSync(join(dir, `b${i}.wav`))) {
      v.push({ rule: 'audio/missing-voice', beat: i,
        detail: `beat ${i} declares a spoken line but ${join(dir, `b${i}.wav`)} is missing and GEMINI_API_KEY is not set` });
    }
    t += b.dur || 0;
  });
  return v;
}

export { AUDIT, checkWriting, checkNumbers, checkMotion, checkHookSelf, checkHookWords, checkBrand, checkCta, checkLength, checkSentences, checkBeatImages };
