/* Turns a film spec (script.json) into one self-contained HTML page that the
   renderer screenshots frame by frame. Everything the page needs is inline:
   fonts, runtime, scenes. No network at render time, ever. */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { THEMES, SIZES } from './themes.mjs';
import { scale } from './type.mjs';
import { TEMPLATES } from '../templates/index.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

export function readSpec(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

export function timing(spec) {
  let t = 0;
  return spec.beats.map((b) => {
    const start = Math.round(t);
    t += b.dur;
    return { ...b, start, dur: Math.round(b.dur) };
  });
}

export function duration(spec) {
  return Math.round(spec.beats.reduce((a, b) => a + b.dur, 0));
}

function fontFaces() {
  const f = (name, file, weight) => `
@font-face{font-family:"${name}";src:url("data:font/woff2;base64,${readFileSync(join(ROOT, 'fonts', file)).toString('base64')}") format("woff2");font-weight:${weight};font-display:block;unicode-range:U+0600-06FF,U+0750-077F,U+08A0-08FF,U+FB50-FDFF,U+FE70-FEFF;}`;
  const l = (name, file, weight) => `
@font-face{font-family:"${name}";src:url("data:font/woff2;base64,${readFileSync(join(ROOT, 'fonts', file)).toString('base64')}") format("woff2");font-weight:${weight};font-display:block;unicode-range:U+0000-024F,U+2000-206F,U+20A0-20CF;}`;
  return [
    f('Alexandria', 'Alexandria-Arabic-400.woff2', 400),
    f('Alexandria', 'Alexandria-Arabic-700.woff2', 700),
    l('Alexandria', 'Alexandria-Latin-400.woff2', 400),
    l('Alexandria', 'Alexandria-Latin-700.woff2', 700)
  ].join('');
}

/* The stack names an Arabic face first and a Latin fallback second. Without the
   explicit fallback the browser picks one for the digits and punctuation and
   they drift to a different weight mid-line. */
const STACK = '"Alexandria","Noto Sans Arabic","Segoe UI",system-ui,sans-serif';

export function buildHtml(spec) {
  const size = SIZES[spec.size];
  if (!size) throw new Error(`unknown size ${spec.size} (use ${Object.keys(SIZES).join(', ')})`);
  const theme = THEMES[spec.theme || 'midnight'];
  if (!theme) throw new Error(`unknown theme ${spec.theme}`);
  const s = scale(spec.size);
  const beats = timing(spec);
  const total = duration(spec);

  const scenes = beats.map((b, i) => {
    const tpl = TEMPLATES[b.template];
    if (!tpl) throw new Error(`beat ${i}: unknown template "${b.template}"`);
    const { html, anim } = tpl(b, { t: theme, size, s, index: i, total: beats.length });
    return { start: b.start, dur: b.dur, html, anim, id: b.id || `b${i}` };
  });

  const css = `
${fontFaces()}
:root{--bg:${theme.bg};--fg:${theme.fg};--muted:${theme.muted};--accent:${theme.accent};--accent2:${theme.accent2};--card:${theme.card};
--safe-t:${Math.round(size.h * size.safe.top)}px;--safe-b:${Math.round(size.h * size.safe.bottom)}px;
--safe-l:${Math.round(size.w * size.safe.left)}px;--safe-r:${Math.round(size.w * size.safe.right)}px;}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:${size.w}px;height:${size.h}px;overflow:hidden;background:var(--bg)}
#stage{position:relative;width:${size.w}px;height:${size.h}px;background:var(--bg);color:var(--fg);
font-family:${STACK};direction:rtl;text-rendering:geometricPrecision;-webkit-font-smoothing:antialiased}
#stage::after{content:"";position:absolute;inset:0;pointer-events:none;
background:radial-gradient(120% 80% at 50% 0%,rgba(255,255,255,0.05),transparent 60%)}
.hk-scene{position:absolute;inset:0;display:none;align-items:center;justify-content:center;
padding:var(--safe-t) var(--safe-r) var(--safe-b) var(--safe-l);z-index:1}
.stack{display:flex;flex-direction:column;gap:${s.gap}px;width:100%;max-width:100%}
.stack.center{align-items:center;text-align:center}
.hk-word{display:inline-block;white-space:pre}
.kicker{font-size:${s.small}px;line-height:1.6;letter-spacing:0;color:var(--accent);font-weight:700}
.head{font-size:${s.display}px;line-height:1.55;letter-spacing:0;font-weight:700;text-align:right;text-wrap:balance}
.sub{font-size:${s.body}px;line-height:1.7;letter-spacing:0;color:var(--muted);text-align:right;font-weight:400}
.rule{height:${Math.round(s.badge / 5)}px;width:38%;background:var(--accent);border-radius:99px;transform-origin:right center;margin-top:${Math.round(s.gap / 2)}px}
.heading{font-size:${s.body}px;line-height:1.6;letter-spacing:0;color:var(--accent);font-weight:700}
.items{list-style:none;display:flex;flex-direction:column;gap:${Math.round(s.gap * 0.8)}px;width:100%}
.item{display:flex;align-items:flex-start;gap:${Math.round(s.gap * 0.6)}px;width:100%}
.badge{flex:0 0 auto;width:${s.badge * 2}px;height:${s.badge * 2}px;border-radius:99px;background:var(--card);
border:2px solid var(--accent);color:var(--accent);font-size:${s.badge}px;line-height:1.5;font-weight:700;
display:flex;align-items:center;justify-content:center}
.item-text{flex:1 1 auto;font-size:${s.title * 0.72}px;line-height:1.65;letter-spacing:0;font-weight:700;text-align:right}
.value{display:flex;align-items:baseline;justify-content:center;gap:${Math.round(s.gap * 0.3)}px;direction:ltr}
.num{font-size:${s.display * 1.9}px;line-height:1.4;letter-spacing:0;font-weight:700;color:var(--accent);font-variant-numeric:tabular-nums}
.suffix{font-size:${s.title}px;line-height:1.5;font-weight:700;color:var(--fg)}
.label{font-size:${s.body}px;line-height:1.7;letter-spacing:0;color:var(--muted);text-align:center}
.mark{font-size:${Math.round(s.display * 1.4)}px;line-height:1.2;color:var(--accent);height:${Math.round(s.display * 1.2)}px;overflow:visible}
.q{font-size:${s.title}px;line-height:1.65;letter-spacing:0;font-weight:700;text-align:right;text-wrap:balance}
.by{font-size:${s.small}px;line-height:1.6;letter-spacing:0;color:var(--muted);text-align:right}
`;

  const runtime = readFileSync(join(ROOT, 'src/runtime/timeline.js'), 'utf8');

  const body = scenes.map((sc, i) =>
    `<section class="hk-scene" data-start="${sc.start}" data-dur="${sc.dur}" data-id="${sc.id}">${sc.html}</section>`
  ).join('\n');

  const animJson = JSON.stringify(scenes.map((sc) => sc.anim));

  const engine = `
(function(){
  HK.digits = ${JSON.stringify(spec.numerals || 'arabic-indic')};
  var ANIM = ${animJson};
  var nodes = Array.prototype.slice.call(document.querySelectorAll('.hk-scene'));
  var scenes = nodes.map(function(el, i){
    var tl = new HK.Timeline();
    ANIM[i].forEach(function(a){
      var target = a.sel ? el.querySelector(a.sel) : null;
      if (!target) return;
      if (a.stagger) {
        Array.prototype.forEach.call(el.querySelectorAll(a.sel), function(node, k){
          tl.add(node, Object.assign({}, a, { start: a.start + k * (a.step || 120), stagger: false }));
        });
        return;
      }
      if (a.kind === 'words') HK.splitWords(target);
      tl.add(target, a);
    });
    return { el: el, start: +el.dataset.start, dur: +el.dataset.dur, tl: tl };
  });
  // numbers and badges go through the film's numeral policy before any frame,
  // so an audit at t=0 sees the same digits the viewer will see
  Array.prototype.forEach.call(document.querySelectorAll('.badge[data-n]'), function(b){
    b.textContent = HK.num(b.getAttribute('data-n'));
  });
  ANIM.forEach(function(list, i){
    list.forEach(function(a){
      if (a.kind === 'count') {
        var el = nodes[i].querySelector(a.sel);
        if (el) el.textContent = HK.num(a.from);
      }
    });
  });
  var safe = ${JSON.stringify({
    top: Math.round(size.h * size.safe.top), bottom: Math.round(size.h * size.safe.bottom),
    left: Math.round(size.w * size.safe.left), right: Math.round(size.w * size.safe.right)
  })};
  var stage = document.getElementById('stage');
  function seek(t){
    scenes.forEach(function(s){
      var vis = t >= s.start && t < s.start + s.dur;
      s.el.style.display = vis ? 'flex' : 'none';
      if (vis) s.tl.seek(t - s.start);
    });
  }
  window.__haraka = {
    duration: ${total},
    size: { w: ${size.w}, h: ${size.h} },
    safe: safe,
    seek: seek,
    /* Every text box that leaves the safe area, measured on the live layout at
       the current seek position. This is the check our own first render failed:
       a title ran past the right edge because it was never measured. */
    auditSafeArea: function(){
      var out = [];
      var sb = stage.getBoundingClientRect();
      var box = { l: sb.left + safe.left, r: sb.right - safe.right, t: sb.top + safe.top, b: sb.bottom - safe.bottom };
      scenes.forEach(function(s){
        if (s.el.style.display === 'none') return;
        var all = s.el.querySelectorAll('*');
        Array.prototype.forEach.call(all, function(el){
          var txt = (el.textContent || '').trim();
          if (!txt) return;
          if (Array.prototype.some.call(el.children, function(c){ return (c.textContent || '').trim().length > 0; })) return;
          if (el.getAttribute('aria-hidden') === 'true') return;   // decoration, not content
          var r = el.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) return;
          var over = { left: box.l - r.left, right: r.right - box.r, top: box.t - r.top, bottom: r.bottom - box.b };
          var worst = Math.max(over.left, over.right, over.top, over.bottom);
          if (worst > 1) {
            out.push({ id: s.el.dataset.id, text: txt.slice(0, 60), px: Math.round(worst),
              sides: Object.keys(over).filter(function(k){ return over[k] > 1; }) });
          }
        });
      });
      return out;
    }
  };
  window.__haraka.ready = document.fonts.ready.then(function(){ return true; });
})();
`;

  return `<!doctype html>
<html lang="ar" dir="rtl">
<head><meta charset="utf-8"><title>${spec.slug || 'haraka'}</title>
<style>${css}</style></head>
<body><div id="stage">${body}</div>
<script>${runtime}</script>
<script>${engine}</script>
</body></html>`;
}
