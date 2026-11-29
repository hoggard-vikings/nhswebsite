// Seasonal winter snow. Plain JS, no dependencies, independent of the React app.
// To turn off: set WINTER_SNOW_ENABLED to false, or delete the winter-snow.js <script> tag in index.html.
// Snow anchors to the same inert markers as fall-leaves.js: data-leaves="logo" | "sponsored-box".
(function () {
  'use strict';

  var WINTER_SNOW_ENABLED = true;
  if (!WINTER_SNOW_ENABLED) return;

  var NS = 'http://www.w3.org/2000/svg';
  var EDGE = '#b4c1d1';
  var GRAVITY = 100;
  var DRAG = 1.6;
  var FLURRY_EVERY_MS = 10000;

  var reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
  var smallMQ = window.matchMedia('(max-width: 600px)');
  var motionOK = !reduceMQ.matches;
  var wasSmall = smallMQ.matches;

  function rand(a, b) { return a + Math.random() * (b - a); }
  function randInt(a, b) { return Math.floor(rand(a, b + 1)); }
  function clampV(v) { return Math.max(-700, Math.min(700, v)); }
  // Small seeded generator so a drift keeps the same shape when it is redrawn at a new width.
  function seeded(seed) {
    return function () {
      seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  var style = document.createElement('style');
  style.textContent = '.nhs-snow,.nhs-snow *{pointer-events:none!important}@media print{.nhs-snow{display:none!important}}';
  document.head.appendChild(style);

  function makeLayer(css) {
    var d = document.createElement('div');
    d.className = 'nhs-snow';
    d.setAttribute('aria-hidden', 'true');
    d.style.cssText = css;
    return d;
  }
  // The header drift lives inside the sticky header so it always moves with it (no drift on mobile scroll).
  // The box drift lives in document coordinates so it scrolls natively with the box (and slides under the header).
  // Falling flakes live in viewport coordinates above everything.
  var fixedLayer = makeLayer('position:fixed;inset:0;overflow:hidden;z-index:60;');
  var docLayer = makeLayer('position:absolute;left:0;top:0;width:0;height:0;z-index:40;');
  var headerLayer = makeLayer('position:absolute;left:0;top:0;width:0;height:0;z-index:1;');
  document.body.appendChild(docLayer);
  document.body.appendChild(fixedLayer);

  var flakes = new Set();
  var drifts = { header: null, box: null };
  var logoEl = null, barEl = null, headerEl = null, boxEl = null;
  var raf = 0, lastT = 0, flurryTimer = 0, gradId = 0;
  var mx = 0, my = 0, mvx = 0, mvy = 0, lastMove = 0;

  // Turn a list of points into a smooth closed outline.
  function smoothPath(pts) {
    var d = 'M' + pts[0][0].toFixed(1) + ',' + pts[0][1].toFixed(1);
    for (var i = 1; i < pts.length - 1; i++) {
      var mxp = (pts[i][0] + pts[i + 1][0]) / 2, myp = (pts[i][1] + pts[i + 1][1]) / 2;
      d += ' Q' + pts[i][0].toFixed(1) + ',' + pts[i][1].toFixed(1) + ' ' + mxp.toFixed(1) + ',' + myp.toFixed(1);
    }
    var last = pts[pts.length - 1];
    return d + ' L' + last[0].toFixed(1) + ',' + last[1].toFixed(1) + ' Z';
  }

  // A snow drift of width w sitting on an edge at y=0: tops[] is the height above the edge, and the
  // underside drapes a little below the edge with rounded drips (plus a few icicles on the box).
  function driftGeometry(w, kind, seed) {
    var R = seeded(seed);
    function rr(a, b) { return a + R() * (b - a); }
    // A few big mounds plus small lumps so the top looks pillowy rather than flat.
    var mounds = kind === 'header'
      ? [{ c: rr(0.46, 0.54), s: 0.2, h: rr(11, 15) }, { c: rr(0.22, 0.3), s: 0.1, h: rr(6, 9) },
        { c: rr(0.36, 0.42), s: 0.07, h: rr(3, 5) }, { c: rr(0.62, 0.7), s: 0.09, h: rr(5, 8) }, { c: rr(0.78, 0.84), s: 0.07, h: rr(3, 5) }]
      : [{ c: rr(0.16, 0.28), s: 0.1, h: rr(9, 13) }, { c: rr(0.68, 0.82), s: 0.08, h: rr(7, 11) }];
    if (kind === 'box') {
      for (var m = 0; m < 6; m++) mounds.push({ c: rr(0.04, 0.96), s: rr(0.025, 0.045), h: rr(1.5, 3.2) });
    } else {
      // Keep a narrow (phone) header drift low so it reads as a pile, not a peak.
      var hs = Math.min(1, w / 160);
      mounds.forEach(function (md) { md.h *= hs; });
    }
    var base = kind === 'header' ? 1.5 : rr(3.5, 5);
    var drips = [], icicles = [];
    for (var x = rr(4, 12); x < w - 6; x += rr(12, 26)) {
      var drip = { x: x, d: rr(1.5, kind === 'box' ? 5 : 3.5), hw: rr(3, 5.5) };
      drips.push(drip);
      if (kind === 'box' && R() < 0.3) icicles.push({ x: x, len: rr(6, 12), hw: rr(1.3, 1.8), top: 1.6 + drip.d - 0.6 });
    }
    var n = Math.max(8, Math.round(w / 3)), tops = [], bottoms = [];
    for (var i = 0; i <= n; i++) {
      var u = i / n, px = u * w;
      var taper = kind === 'header' ? Math.pow(Math.sin(Math.PI * u), 0.6) : Math.min(1, px / 7, (w - px) / 7);
      var h = base;
      mounds.forEach(function (m) { h += m.h * Math.exp(-Math.pow((u - m.c) / m.s, 2)); });
      h += (R() - 0.5) * 1.1;
      tops.push(Math.max(0, h * taper));
      var b = 1.6;
      drips.forEach(function (dp) {
        var t = (px - dp.x) / dp.hw;
        if (Math.abs(t) < 1) b += dp.d * (Math.cos(Math.PI * t) + 1) / 2;
      });
      bottoms.push(Math.max(0, b * taper));
    }
    var outline = tops.map(function (t, k) { return [k / n * w, -t]; })
      .concat(bottoms.map(function (b, k) { return [k / n * w, b]; }).reverse());
    var H = Math.max.apply(null, tops) + 2;
    var D = Math.max.apply(null, bottoms.concat(icicles.map(function (c) { return c.top + c.len; }))) + 2;
    return { d: smoothPath(outline), icicles: icicles, tops: tops, H: H, D: D };
  }

  function renderDrift(dr) {
    var g = driftGeometry(dr.w, dr.kind, dr.seed);
    dr.tops = g.tops;
    dr.H = g.H;
    var id = 'nhs-snow-fill-' + (++gradId);
    dr.el.setAttribute('width', dr.w.toFixed(1));
    dr.el.setAttribute('height', (g.H + g.D).toFixed(1));
    dr.el.setAttribute('viewBox', '0 ' + (-g.H).toFixed(1) + ' ' + dr.w.toFixed(1) + ' ' + (g.H + g.D).toFixed(1));
    var ice = g.icicles.map(function (c) {
      return '<path d="M' + (c.x - c.hw).toFixed(1) + ',' + c.top.toFixed(1) + ' L' + c.x.toFixed(1) + ',' + (c.top + c.len).toFixed(1) +
        ' L' + (c.x + c.hw).toFixed(1) + ',' + c.top.toFixed(1) + ' Z" fill="#f3f7fb" stroke="' + EDGE + '" stroke-width="0.6" stroke-linejoin="round"/>';
    }).join('');
    dr.el.innerHTML =
      '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/>' +
      '<stop offset="0.55" stop-color="#f6f9fc"/><stop offset="1" stop-color="#d9e3ee"/></linearGradient></defs>' + ice +
      '<path d="' + g.d + '" fill="url(#' + id + ')" stroke="' + EDGE + '" stroke-width="1" stroke-linejoin="round"/>';
  }

  function makeDrift(kind, w) {
    var el = document.createElementNS(NS, 'svg');
    el.style.cssText = 'position:absolute;left:0;top:0;overflow:visible;filter:drop-shadow(0 1px 1.6px rgba(25,40,70,.3));';
    var dr = { el: el, kind: kind, w: w, seed: Math.floor(Math.random() * 1e9), ax: 0, x: 0, edge: 0, H: 0, tops: [], cool: 0 };
    renderDrift(dr);
    return dr;
  }

  function removeDrift(key) {
    if (drifts[key]) drifts[key].el.remove();
    drifts[key] = null;
  }

  function topAt(dr, lx) {
    var n = dr.tops.length - 1;
    return dr.tops[Math.max(0, Math.min(n, Math.round(lx / dr.w * n)))];
  }

  function placeDrift(dr) {
    dr.el.style.transform = 'translate(' + dr.x.toFixed(1) + 'px,' + (dr.edge - dr.H).toFixed(1) + 'px)';
  }

  function rects() {
    return {
      bar: barEl && barEl.getBoundingClientRect(),
      logo: logoEl && logoEl.getBoundingClientRect(),
      hdr: headerEl && headerEl.getBoundingClientRect(),
      box: boxEl && boxEl.getBoundingClientRect(),
    };
  }

  function layout() {
    var r = rects();
    var h = drifts.header;
    if (h && r.hdr && r.bar && r.logo) {
      h.x = r.logo.right + h.ax - r.hdr.left;
      h.edge = r.bar.bottom - r.hdr.top;
      placeDrift(h);
    }
    var b = drifts.box;
    if (b && r.box) {
      var w = r.box.width + 6;
      if (Math.abs(w - b.w) > 0.5) { b.w = w; renderDrift(b); }
      b.x = r.box.left + window.scrollX - 3;
      b.edge = r.box.top + window.scrollY;
      placeDrift(b);
    }
  }

  function buildHeader() {
    removeDrift('header');
    if (!logoEl || !barEl) return;
    var bar = barEl.getBoundingClientRect(), logo = logoEl.getBoundingClientRect();
    var small = smallMQ.matches;
    var start = logo.right + (small ? 2 : 6);
    var limit = bar.right - 12;
    Array.prototype.forEach.call(barEl.children, function (c) {
      if (c === logoEl) return;
      var cr = c.getBoundingClientRect();
      if (cr.width && cr.left > logo.right) limit = Math.min(limit, cr.left - 14);
    });
    var dr = makeDrift('header', Math.max(40, Math.min(small ? 96 : 180, limit - start)));
    dr.ax = start - logo.right;
    drifts.header = dr;
    headerLayer.appendChild(dr.el);
    layout();
  }

  function buildBox() {
    removeDrift('box');
    if (!boxEl) return;
    var dr = makeDrift('box', boxEl.getBoundingClientRect().width + 6);
    drifts.box = dr;
    docLayer.appendChild(dr.el);
    layout();
  }

  var ro = new ResizeObserver(layout);
  ro.observe(document.body);

  function refreshAnchors() {
    var logo = document.querySelector('[data-leaves="logo"]');
    if (logo !== logoEl) {
      if (logoEl) { ro.unobserve(logoEl); ro.unobserve(barEl); }
      logoEl = logo;
      barEl = logo ? logo.parentElement : null;
      headerEl = logo ? logo.closest('header') : null;
      if (logoEl) { ro.observe(logoEl); ro.observe(barEl); }
      if (headerEl && headerLayer.parentNode !== headerEl) headerEl.appendChild(headerLayer);
      buildHeader();
    }
    var box = document.querySelector('[data-leaves="sponsored-box"]');
    if (box !== boxEl) {
      if (boxEl) ro.unobserve(boxEl);
      boxEl = box;
      if (boxEl) ro.observe(boxEl);
      buildBox();
    }
  }

  // Six-armed crystal, drawn twice (soft dark outline under white) so it reads on light and dark backgrounds.
  var ARM = 'M0,0 L0,-5 M0,-3 L-1.5,-4.3 M0,-3 L1.5,-4.3';
  var CRYSTAL = [0, 60, 120, 180, 240, 300].map(function (a) { return '<path transform="rotate(' + a + ')" d="' + ARM + '"/>'; }).join('');

  function makeFlake(size, crystal) {
    var el = document.createElementNS(NS, 'svg');
    el.setAttribute('viewBox', '-6 -6 12 12');
    el.setAttribute('width', size.toFixed(1));
    el.setAttribute('height', size.toFixed(1));
    el.style.cssText = 'position:absolute;left:0;top:0;overflow:visible;transform-origin:50% 50%;will-change:transform,opacity;';
    el.innerHTML = crystal
      ? '<g fill="none" stroke-linecap="round" stroke="rgba(80,100,130,.45)" stroke-width="2.4">' + CRYSTAL + '</g>' +
        '<g fill="none" stroke-linecap="round" stroke="#ffffff" stroke-width="1.2">' + CRYSTAL + '</g>'
      : '<circle r="4.2" fill="#ffffff" stroke="rgba(90,110,140,.5)" stroke-width="0.9"/>';
    var f = {
      el: el, s: size, x: 0, y: 0, vx: 0, vy: 0, a: rand(0, 360), av: rand(-40, 40),
      gravity: GRAVITY, sway: rand(50, 110), omega: rand(0.8, 1.6), phase: rand(0, 6.283),
      time: 0, born: performance.now(), life: 7, fadeAt: 0, opacity: 1, cool: 0,
    };
    flakes.add(f);
    fixedLayer.appendChild(el);
    return f;
  }

  function applyFlake(f) {
    var h = f.s / 2;
    f.el.style.transform = 'translate(' + (f.x - h).toFixed(1) + 'px,' + (f.y - h).toFixed(1) + 'px) rotate(' + f.a.toFixed(1) + 'deg)';
    f.el.style.opacity = Math.max(0, f.opacity).toFixed(2);
  }

  function removeFlake(f) {
    f.el.remove();
    flakes.delete(f);
  }

  // Lifetime and fade use the wall clock, so a slow frame rate can't stretch a flurry into the next one.
  function stepFlake(f, dt, now, vw, vh) {
    f.time += dt;
    f.vx += (f.sway * Math.sin(f.time * f.omega + f.phase) - DRAG * f.vx) * dt;
    f.vy += (f.gravity - DRAG * f.vy) * dt;
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    f.a += f.av * dt;
    if (!f.fadeAt && ((now - f.born) / 1000 > f.life || f.y > vh * 0.75)) f.fadeAt = now;
    if (f.fadeAt) f.opacity = 1 - (now - f.fadeAt) / 1200;
    if (f.opacity <= 0 || f.y > vh + 20 || f.x < -20 || f.x > vw + 20) return removeFlake(f);
    applyFlake(f);
  }

  function wake() {
    if (!raf && motionOK && !document.hidden) raf = requestAnimationFrame(frame);
  }

  function frame(t) {
    raf = 0;
    var dt = lastT ? Math.min((t - lastT) / 1000, 0.05) : 1 / 60;
    lastT = t;
    var vw = window.innerWidth, vh = window.innerHeight;
    flakes.forEach(function (f) { stepFlake(f, dt, t, vw, vh); });
    if (flakes.size) raf = requestAnimationFrame(frame);
    else lastT = 0;
  }

  // Each flurry is spawned within 1.5s and fades by ~9.5s, so flurries 10s apart never overlap.
  function dropFlake(vw, spread) {
    if (!motionOK || document.hidden) return;
    var crystal = Math.random() < 0.35;
    var f = makeFlake(crystal ? rand(10, 15) : rand(5, 9), crystal);
    f.x = vw - rand(24, spread);
    f.y = -12;
    f.vx = rand(-10, 4);
    f.vy = rand(20, 45);
    f.gravity = GRAVITY * rand(0.8, 1.15);
    f.life = 7;
    applyFlake(f);
    wake();
  }

  function flurry() {
    if (!motionOK || document.hidden || smallMQ.matches) return;
    var vw = window.innerWidth, spread = Math.min(300, vw * 0.28), n = randInt(6, 9);
    for (var i = 0; i < n; i++) setTimeout(dropFlake, rand(0, 1500), vw, spread);
  }

  function scheduleFlurry() {
    clearTimeout(flurryTimer);
    if (!motionOK || document.hidden) return;
    flurryTimer = setTimeout(function () {
      flurry();
      scheduleFlurry();
    }, FLURRY_EVERY_MS);
  }

  // A fast mouse sweep across a drift kicks up a small puff of snow; the drift itself stays.
  function puffFrom(dr, now, speed) {
    if (!dr || dr.cool > now) return;
    var ox, oy;
    if (dr.kind === 'header') {
      var hr = headerEl.getBoundingClientRect();
      ox = hr.left; oy = hr.top;
    } else {
      ox = -window.scrollX; oy = -window.scrollY;
    }
    var lx = mx - ox - dr.x;
    if (lx < 0 || lx > dr.w) return;
    var surface = oy + dr.edge - topAt(dr, lx);
    if (my < surface - 16 || my > oy + dr.edge + 6) return;
    dr.cool = now + 280;
    var n = randInt(3, 5);
    for (var i = 0; i < n; i++) {
      var f = makeFlake(rand(4.5, 7), false);
      f.x = Math.max(ox + dr.x + 2, Math.min(ox + dr.x + dr.w - 2, mx + rand(-8, 8)));
      f.y = surface + rand(-1, 2);
      f.vx = clampV(mvx * 0.18 + rand(-35, 35));
      f.vy = -(50 + Math.min(speed, 1200) * 0.07) - rand(0, 30);
      f.gravity = 150;
      f.sway = rand(20, 50);
      f.life = 1.3;
      applyFlake(f);
    }
    wake();
  }

  function gust() {
    var speed = Math.hypot(mvx, mvy);
    if (speed < 40) return;
    var now = performance.now(), moved = false;
    flakes.forEach(function (f) {
      if (f.cool > now) return;
      var dx = f.x - mx, dy = f.y - my, d = Math.hypot(dx, dy), reach = 40;
      if (d > reach) return;
      var k = Math.min(speed, 1200) * (1 - d / reach);
      f.vx = clampV(f.vx + (mvx / speed) * k * 0.45 + (d > 0.5 ? dx / d : 0) * k * 0.1);
      f.vy = clampV(f.vy + (mvy / speed) * k * 0.3 - k * 0.08);
      f.cool = now + 90;
      moved = true;
    });
    if (speed > 220) {
      puffFrom(drifts.header, now, speed);
      puffFrom(drifts.box, now, speed);
    }
    if (moved) wake();
  }

  window.addEventListener('pointermove', function (e) {
    if (e.pointerType !== 'mouse') return;
    var dt = (e.timeStamp - lastMove) / 1000;
    if (lastMove && dt <= 0) return;
    if (lastMove && dt < 0.12) {
      mvx = mvx * 0.35 + ((e.clientX - mx) / dt) * 0.65;
      mvy = mvy * 0.35 + ((e.clientY - my) / dt) * 0.65;
    } else {
      mvx = 0;
      mvy = 0;
    }
    mx = e.clientX;
    my = e.clientY;
    lastMove = e.timeStamp;
    if (motionOK && !document.hidden) gust();
  }, { passive: true });

  window.addEventListener('resize', function () {
    if (smallMQ.matches !== wasSmall) {
      wasSmall = smallMQ.matches;
      buildHeader();
    }
    layout();
  }, { passive: true });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      cancelAnimationFrame(raf);
      raf = 0;
      lastT = 0;
      clearTimeout(flurryTimer);
    } else {
      scheduleFlurry();
      wake();
    }
  });

  reduceMQ.addEventListener('change', function () {
    motionOK = !reduceMQ.matches;
    if (motionOK) {
      scheduleFlurry();
      return;
    }
    cancelAnimationFrame(raf);
    raf = 0;
    lastT = 0;
    clearTimeout(flurryTimer);
    Array.from(flakes).forEach(removeFlake);
  });

  // The app swaps pages by re-rendering, so watch for anchors appearing and disappearing.
  new MutationObserver(refreshAnchors).observe(document.getElementById('root') || document.body, { childList: true, subtree: true });
  refreshAnchors();
  scheduleFlurry();
})();
