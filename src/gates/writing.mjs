/* The writing layer, as checks rather than advice.
   These four beats are what a promo needs to hold someone: a hook that lands
   inside the first second, the question the viewer is already asking, one
   concrete example, and a turn that reframes it. They came out of tearing down
   a real video where 375 views averaged 4 seconds of 36 and 3.4% reached 20. */

const ROLES = ['hook', 'question', 'example', 'turn'];

export function checkWriting(spec) {
  const v = [];
  const beats = spec.beats || [];
  if (!beats.length) return [{ rule: 'writing/empty', detail: 'no beats' }];

  const first = beats[0];
  if (first.role !== 'hook') v.push({ rule: 'writing/hook-first', detail: `first beat role is "${first.role}"; the first beat must be the hook` });
  if (first.start !== undefined && first.start !== 0) v.push({ rule: 'writing/hook-start', detail: 'hook does not start at 0' });
  if (first.dur < 900) v.push({ rule: 'writing/hook-window', detail: `hook lasts ${first.dur}ms; the hook must be readable inside the first 900ms` });
  // the hook's own entrance has to finish inside 0.9s, not just start there
  if (first.template === 'title' && first.dur < 900) v.push({ rule: 'writing/hook-entrance', detail: 'hook animation does not complete before 900ms' });

  for (const role of ['question', 'example', 'turn']) {
    if (!beats.some((b) => b.role === role)) v.push({ rule: `writing/missing-${role}`, detail: `no beat with role "${role}"` });
  }
  const last = beats[beats.length - 1];
  if (last.role !== 'turn') v.push({ rule: 'writing/turn-last', detail: `last beat role is "${last.role}"; the film must end on the turn` });

  const total = beats.reduce((a, b) => a + b.dur, 0);
  if (total < 6000) v.push({ rule: 'writing/too-short', detail: `${total}ms is below the 6s floor` });
  if (total > 60000) v.push({ rule: 'writing/too-long', detail: `${total}ms is past the 60s ceiling; cut beats, do not shrink type` });

  beats.forEach((b, i) => {
    if (b.dur > 6000 && !b.stretch) v.push({ rule: 'writing/beat-too-long', beat: i,
      detail: `beat ${i} holds ${b.dur}ms with no stretch; a beat that long must keep the screen moving (set "stretch": true)` });
    const len = (b.text || '').length;
    if (b.template === 'title' && len > 64) v.push({ rule: 'writing/line-length', beat: i, detail: `title line is ${len} chars; 64 is the readable ceiling at this type size` });
    if (b.template === 'quote' && len > 120) v.push({ rule: 'writing/line-length', beat: i, detail: `quote is ${len} chars` });
    (b.items || []).forEach((it, k) => {
      if (it.length > 52) v.push({ rule: 'writing/item-length', beat: i, detail: `item ${k} is ${it.length} chars; 52 is the ceiling` });
    });
  });
  return v;
}

/* The numerals gate checks the glyphs. This one checks the meaning: a number the
   viewer reads must also be a number the viewer hears, or the film contradicts
   itself in the same second. Numbers written as words cannot be matched by a
   machine, so the beat declares the spoken form in `spoken_digits`. */
const AR2LAT = { '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9', '٫': '.', '٬': '' };

export function normalizeNumbers(str = '') {
  return String(str)
    .replace(/[٠-٩٫٬]/g, (c) => AR2LAT[c] ?? c)
    .replace(/[^0-9.]+/g, ' ')
    .split(' ')
    .filter((t) => /[0-9]/.test(t))
    .map((t) => t.replace(/^\.+|\.+$/g, ''))
    .filter(Boolean);
}

export function checkNumbers(spec) {
  const v = [];
  (spec.beats || []).forEach((b, i) => {
    const onScreen = normalizeNumbers(b.text || '');
    if (!onScreen.length) return;
    const spoken = new Set([...normalizeNumbers(b.say || ''), ...normalizeNumbers(b.spoken_digits || '')]);
    if (!spoken.size) {
      v.push({ rule: 'writing/number-unspoken', beat: i,
        detail: `beat ${i} shows ${onScreen.join(', ')} but the voice line says no number; add "spoken_digits" with the spoken form` });
      return;
    }
    for (const n of onScreen) {
      if (!spoken.has(n)) v.push({ rule: 'writing/number-mismatch', beat: i,
        detail: `beat ${i} shows ${n} but the voice says ${[...spoken].join(', ')}` });
    }
  });
  return v;
}

export const ROLES_REF = ROLES;
