import { AUDIT } from './arabic.mjs';
import { checkWriting, checkNumbers } from './writing.mjs';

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

export { AUDIT, checkWriting, checkNumbers };
