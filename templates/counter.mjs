const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function counter(beat, ctx) {
  const html = `
  <div class="stack center">
    <div class="value" dir="ltr"><span class="num">0</span><span class="suffix" dir="rtl">${esc(beat.suffix || '')}</span></div>
    <div class="label" dir="rtl">${esc(beat.label || '')}</div>
  </div>`;
  const D = beat.dur || 3000;
  // a stretched beat counts to its figure inside the first 2.2s and then holds
  // there on purpose: the number is the point, the hold is where it lands
  const countDur = beat.stretch ? Math.min(2200, Math.max(900, D - 800)) : 1100;
  const labelAt = beat.stretch ? Math.round(D * 0.6) : 520;
  const anim = [
    { sel: '.num', kind: 'count', from: beat.from ?? 0, to: beat.to ?? 100, start: 120, dur: countDur, ease: 'outCubic' },
    { sel: '.value', from: { opacity: 0, scale: 0.9 }, to: { opacity: 1, scale: 1 }, start: 0, dur: 420, ease: 'outBack' },
    { sel: '.label', from: { opacity: 0, y: 16 }, to: { opacity: 1, y: 0 }, start: labelAt, dur: 460 }
  ];
  return { html, anim };
}
