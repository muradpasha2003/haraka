const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function title(beat, ctx) {
  const { t } = ctx;
  const kicker = beat.kicker
    ? `<div class="kicker" dir="rtl">${esc(beat.kicker)}</div>`
    : '';
  const sub = beat.sub ? `<div class="sub" dir="rtl">${esc(beat.sub)}</div>` : '';
  const html = `
  <div class="stack">
    ${kicker}
    <h1 class="head" dir="rtl">${esc(beat.text)}</h1>
    ${sub}
    <div class="rule"></div>
  </div>`;
  const D = beat.dur || 2400;
  /* Convention: a spoken beat lasts its clip plus a 500ms tail. So the clip ends
     at D-500 and its midpoint is (D-500)/2. A subtitle timed to the clip lands
     with the spoken sentence instead of sitting under its first words, which is
     what a viewer reads as "the caption is early". */
  const late = beat.stretch ? Math.round((D - 500) * 0.5) : 420;
  const ruleAt = beat.stretch ? Math.round(D * 0.3) : 260;
  const anim = [
    { sel: '.head', kind: 'words', start: beat.hook ? 0 : 60, dur: beat.hook ? 620 : 700, rise: 26, ease: 'outCubic' },
    { sel: '.rule', from: { scale: 0 }, to: { scale: 1 }, start: ruleAt, dur: 520, ease: 'outExpo' }
  ];
  if (beat.kicker) anim.push({ sel: '.kicker', from: { opacity: 0, y: 14 }, to: { opacity: 1, y: 0 }, start: 80, dur: 380 });
  if (beat.sub) anim.push({ sel: '.sub', from: { opacity: 0, y: 18 }, to: { opacity: 1, y: 0 }, start: late, dur: 460 });
  return { html, anim };
}
