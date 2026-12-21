/* First motion, not first frame.
   A static screen in the opening half second loses the viewer before the film
   has said anything: the Ajr video sat still for 0.9 seconds, averaged 4 seconds
   of watch time on 375 views. Motion is a property of the template, so it is
   checked on the template's own animation list rather than described in a doc. */
import { TEMPLATES } from '../../templates/index.mjs';
import { THEMES, SIZES } from '../themes.mjs';
import { scale } from '../type.mjs';

const MOVES = ['opacity', 'x', 'y', 'scale', 'rotate', 'blur'];

function animates(a) {
  if (!a) return false;
  if (a.kind === 'words' || a.kind === 'count') return true;
  const from = a.from || {};
  const to = a.to || {};
  return MOVES.some((k) => k in to || k in from);
}

export function checkMotion(spec, buildAnim) {
  const v = [];
  const size = SIZES[spec.size] || SIZES['1080x1920'];
  const ctx = { t: THEMES[spec.theme || 'midnight'], size, s: scale(spec.size || '1080x1920') };
  const build = buildAnim || ((beat, c) => {
    const tpl = TEMPLATES[beat.template];
    return tpl ? tpl(beat, c).anim : [];
  });

  (spec.beats || []).forEach((b, i) => {
    const anim = build(b, ctx) || [];
    const early = anim.filter((a) => a && a.start <= 500 && a.dur > 0 && animates(a));
    if (!early.length) {
      v.push({ rule: 'motion/opening', beat: i,
        detail: `beat ${i} (${b.template}) has no motion in its first 500ms; the screen is static when the viewer decides to stay` });
    }
  });
  return v;
}
