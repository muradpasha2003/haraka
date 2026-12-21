const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function counter(beat, ctx) {
  const html = `
  <div class="stack center">
    <div class="value" dir="ltr"><span class="num">0</span><span class="suffix" dir="rtl">${esc(beat.suffix || '')}</span></div>
    <div class="label" dir="rtl">${esc(beat.label || '')}</div>
  </div>`;
  const D = beat.dur || 3000;
  const countDur = beat.stretch ? Math.max(1100, D - 1000) : 1100;
  const labelAt = beat.stretch ? Math.round(D * 0.6) : 520;
  const anim = [
    { sel: '.num', kind: 'count', from: beat.from ?? 0, to: beat.to ?? 100, start: 120, dur: countDur, ease: 'outExpo' },
    { sel: '.value', from: { opacity: 0, scale: 0.9 }, to: { opacity: 1, scale: 1 }, start: 0, dur: 420, ease: 'outBack' },
    { sel: '.label', from: { opacity: 0, y: 16 }, to: { opacity: 1, y: 0 }, start: labelAt, dur: 460 }
  ];
  return { html, anim };
}
