const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function quote(beat, ctx) {
  const html = `
  <div class="stack">
    <div class="mark" aria-hidden="true">«</div>
    <blockquote class="q" dir="rtl">${esc(beat.text)}</blockquote>
    ${beat.by ? `<div class="by" dir="rtl">— ${esc(beat.by)}</div>` : ''}
  </div>`;
  const anim = [
    { sel: '.mark', from: { opacity: 0, scale: 0.6 }, to: { opacity: 0.9, scale: 1 }, start: 0, dur: 420, ease: 'outBack' },
    { sel: '.q', kind: 'words', start: 140, dur: 760, rise: 14 },
    beat.by ? { sel: '.by', from: { opacity: 0 }, to: { opacity: 1 }, start: beat.stretch ? Math.round((beat.dur || 2600) * 0.6) : 780, dur: 420 } : null
  ].filter(Boolean);
  return { html, anim };
}
