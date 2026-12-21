/* The Arabic gate. It runs inside the rendered page, against computed styles,
   because that is the only place the truth exists: a stylesheet can look right
   and still compute to a broken line. Every violation here fails the build. */

export const AUDIT = `(function(){
  var out = [];
  var AR = /[\\u0620-\\u064A\\u066E-\\u06D3\\u06FA-\\u06FF]/;
  var PRES = /[\\uFB50-\\uFDFF\\uFE70-\\uFEFF]/;   // presentation forms = text shaped twice
  var ARD = /[\\u0660-\\u0669\\u06F0-\\u06F9]/;
  var LATD = /[0-9]/;
  var policy = HK.digits;
  var scenes = Array.prototype.slice.call(document.querySelectorAll('.hk-scene'));

  function push(o){ out.push(o); }

  scenes.forEach(function(scene){
    var all = Array.prototype.slice.call(scene.querySelectorAll('*'));
    all.forEach(function(el){
      var txt = (el.textContent || '').trim();
      if (!txt) return;
      var hasChildText = Array.prototype.some.call(el.children, function(c){ return (c.textContent || '').trim().length > 0; });
      if (hasChildText) return;                       // leaf text nodes only
      var cs = getComputedStyle(el);
      var hasAr = AR.test(txt);

      if (PRES.test(txt)) push({ rule: 'presentation-forms', el: el.className || el.tagName, text: txt.slice(0,40),
        detail: 'text contains pre-shaped presentation forms; the shaper will shape it a second time' });

      if (hasAr) {
        if (cs.direction !== 'rtl') push({ rule: 'direction', el: el.className || el.tagName, text: txt.slice(0,40),
          detail: 'computed direction is ' + cs.direction + '; Arabic runs must be dir=rtl' });

        var ls = cs.letterSpacing === 'normal' ? 0 : parseFloat(cs.letterSpacing);
        if (ls < 0) push({ rule: 'negative-letter-spacing', el: el.className || el.tagName, text: txt.slice(0,40),
          detail: 'letter-spacing ' + cs.letterSpacing + ' pulls joined letters apart' });

        var lh = parseFloat(cs.lineHeight) / parseFloat(cs.fontSize);
        if (!(lh >= 1.5)) push({ rule: 'line-height', el: el.className || el.tagName, text: txt.slice(0,40),
          detail: 'line-height ratio ' + lh.toFixed(2) + '; Arabic needs >= 1.5 or marks clip' });

        var fams = cs.fontFamily.split(',').map(function(f){ return f.trim().replace(/^"|"$/g,''); });
        if (fams.length < 2) push({ rule: 'font-fallback', el: el.className || el.tagName, text: txt.slice(0,40),
          detail: 'font stack has no Latin fallback: ' + cs.fontFamily });
        var loaded = [];
        document.fonts.forEach(function(ff){ if (ff.status === 'loaded') loaded.push(ff.family.replace(/"/g,'')); });
        if (loaded.indexOf(fams[0]) < 0) push({ rule: 'font-loaded', el: el.className || el.tagName,
          text: txt.slice(0,40), detail: 'primary family "' + fams[0] + '" is not loaded (loaded: ' + loaded.join(', ') + ')' });

      }

      // numeral policy applies to every text node, Arabic letters or not: a
      // counter is the most common place a Latin digit sneaks into an Arabic film
      var ar = ARD.test(txt), la = LATD.test(txt);
      if (ar && la) push({ rule: 'numerals-mixed', el: el.className || el.tagName, text: txt.slice(0,40),
        detail: 'Arabic-Indic and Latin digits in one line' });
      else if (policy === 'arabic-indic' && la) push({ rule: 'numerals', el: el.className || el.tagName, text: txt.slice(0,40),
        detail: 'Latin digits while the film declares arabic-indic' });
      else if (policy === 'latin' && ar) push({ rule: 'numerals', el: el.className || el.tagName, text: txt.slice(0,40),
        detail: 'Arabic-Indic digits while the film declares latin' });
    });

    // Word-level reveal only. If a container was split per letter, the siblings
    // average about one character and Arabic comes out disconnected.
    var words = Array.prototype.slice.call(scene.querySelectorAll('.hk-word'));
    if (words.length >= 4) {
      var avg = words.reduce(function(a,w){ return a + w.textContent.trim().length; }, 0) / words.length;
      if (avg <= 1.2) push({ rule: 'fragmentation', el: 'word spans', text: words.slice(0,6).map(function(w){return w.textContent;}).join('|'),
        detail: 'text was split into ' + words.length + ' spans averaging ' + avg.toFixed(1) + ' chars; Arabic is shaped per text run' });
    }
  });
  return out;
})()`;
