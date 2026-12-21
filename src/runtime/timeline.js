/* haraka in-page runtime.
   Rule 1: the renderer never plays in real time. Every frame is a seek(t), so a
   spec always produces the same frames on any machine, at any speed.
   Rule 2: Arabic is revealed by word, never by letter. Per-character spans break
   joining: the browser shapes each text run separately, so "بيت" split into
   three spans renders as three disconnected letters. */
(function () {
  'use strict';
  var EASE = {
    linear: function (p) { return p; },
    outCubic: function (p) { return 1 - Math.pow(1 - p, 3); },
    inOutCubic: function (p) { return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; },
    outExpo: function (p) { return p >= 1 ? 1 : 1 - Math.pow(2, -10 * p); },
    outBack: function (p) { var c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2); },
    inOutQuart: function (p) { return p < 0.5 ? 8 * p * p * p * p : 1 - Math.pow(-2 * p + 2, 4) / 2; }
  };
  var AR = ['\u0660','\u0661','\u0662','\u0663','\u0664','\u0665','\u0666','\u0667','\u0668','\u0669'];

  function apply(el, k, v) {
    if (k === 'opacity') { el.style.opacity = String(v); return; }
    if (k === 'blur') { el.style.filter = v > 0.01 ? 'blur(' + v + 'px)' : 'none'; return; }
    var s = el.__hk || (el.__hk = { x: 0, y: 0, scale: 1, rotate: 0 });
    if (k === 'x' || k === 'y' || k === 'scale' || k === 'rotate') {
      s[k] = v;
      el.style.transform = 'translate3d(' + s.x + 'px,' + s.y + 'px,0) scale(' + s.scale + ') rotate(' + s.rotate + 'deg)';
      return;
    }
    el.style[k] = v;
  }

  function Timeline() { this.tracks = []; }
  Timeline.prototype.add = function (el, o) {
    if (!el) throw new Error('timeline: element not found for ' + (o.sel || '?'));
    var t = Object.assign({ el: el }, o);
    this.tracks.push(t);
    return this;
  };
  Timeline.prototype.seek = function (ms) {
    for (var i = 0; i < this.tracks.length; i++) {
      var tr = this.tracks[i];
      var p = tr.dur <= 0 ? 1 : Math.min(1, Math.max(0, (ms - tr.start) / tr.dur));
      var e = (EASE[tr.ease] || EASE.outCubic)(p);
      if (tr.kind === 'count') {
        var v = Math.round(tr.from + (tr.to - tr.from) * e);
        tr.el.textContent = HK.num(v);
        continue;
      }
      if (tr.kind === 'words') {
        var kids = tr.el.children, n = kids.length;
        for (var j = 0; j < n; j++) {
          var wp = Math.min(1, Math.max(0, p * n - j));
          var we = (EASE[tr.ease] || EASE.outCubic)(wp);
          kids[j].style.opacity = String(we);
          kids[j].style.transform = 'translate3d(0,' + ((1 - we) * (tr.rise == null ? 16 : tr.rise)) + 'px,0)';
        }
        continue;
      }
      var from = tr.from || {}, to = tr.to || {};
      for (var k in to) {
        var a = from[k] === undefined ? to[k] : from[k];
        apply(tr.el, k, a + (to[k] - a) * e);
      }
    }
  };

  var HK = window.HK = {
    digits: 'arabic-indic',
    Timeline: Timeline,
    num: function (n) {
      var s = String(n);
      if (this.digits !== 'arabic-indic') return s;
      return s.replace(/[0-9]/g, function (d) { return AR[+d]; });
    },
    splitWords: function (el) {
      var words = (el.textContent || '').trim().split(/\s+/).filter(Boolean);
      el.textContent = '';
      var out = [];
      for (var i = 0; i < words.length; i++) {
        var span = document.createElement('span');
        span.className = 'hk-word';
        span.textContent = words[i];
        el.appendChild(span);
        if (i < words.length - 1) el.appendChild(document.createTextNode(' '));
        out.push(span);
      }
      return out;
    }
  };
})();
