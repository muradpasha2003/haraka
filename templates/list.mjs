const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function list(beat, ctx) {
  const items = beat.items || [];
  const html = `
  <div class="stack">
    ${beat.heading ? `<div class="heading" dir="rtl">${esc(beat.heading)}</div>` : ''}
    <ol class="items">
      ${items.map((it, i) => `
        <li class="item">
          <span class="badge" data-n="${i + 1}"></span>
          <span class="item-text" dir="rtl">${esc(it)}</span>
        </li>`).join('')}
    </ol>
  </div>`;
  const anim = [];
  if (beat.heading) anim.push({ sel: '.heading', from: { opacity: 0, y: 16 }, to: { opacity: 1, y: 0 }, start: 0, dur: 420 });
  // a list that runs as long as its voice line spreads its items across the
  // whole beat instead of dumping them in the first second
  const step = beat.stretch
    ? Math.max(240, Math.round(((beat.dur || 3600) - 900) / Math.max(1, items.length)))
    : 240;
  anim.push({ sel: '.item', from: { opacity: 0, y: 24 }, to: { opacity: 1, y: 0 }, start: 260, dur: 460, stagger: true, step });
  return { html, anim };
}
