/* Visual effects. Loaded before main.js. Everything here is decoration: the page works without it,
   and visitors who turn off motion get still versions. */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var css = getComputedStyle(document.documentElement);
  function tok(n) { return css.getPropertyValue(n).trim(); }

  /* ── Background: a loss landscape with optimisers running gradient descent on it ──
     A grid of dots shows the height of a slowly shifting surface (a few Gaussian wells).
     A handful of particles descend it with momentum and leave trails. The cursor adds a well
     of its own, so the particles drift towards it. When one settles, it respawns elsewhere. */
  (function () {
    var cv = document.getElementById("bg");
    if (!cv || !cv.getContext) return;
    var ctx = cv.getContext("2d");
    var W, H, dpr, GAP, wells, parts, mouse = { x: -1e4, y: -1e4, on: 0 }, t = 0, running = false;
    var ACC = "79, 209, 197", AMB = "242, 179, 61";

    function setup() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth; H = window.innerHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      GAP = W < 640 ? 22 : 28;
      var n = W < 640 ? 3 : 4, s = Math.max(W, H);
      wells = [];
      for (var i = 0; i < n; i++) {
        wells.push({ ax: 0.15 + Math.random() * 0.7, ay: 0.15 + Math.random() * 0.7, fx: 0.00007 + Math.random() * 0.00009,
          fy: 0.00006 + Math.random() * 0.0001, ph: Math.random() * 6.3, d: 0.8 + Math.random() * 0.5, s: s * (0.12 + Math.random() * 0.1) });
      }
      parts = [];
      for (i = 0; i < (W < 640 ? 5 : 9); i++) { var q = spawn({}); q.age = Math.random() * q.life * 0.6; parts.push(q); }
    }

    function spawn(p) {
      p.x = Math.random() * W; p.y = Math.random() * H; p.vx = 0; p.vy = 0; p.trail = []; p.still = 0;
      p.life = 360 + Math.random() * 420; p.age = 0;
      return p;
    }

    function wellPos(w) {
      return { x: (w.ax + 0.12 * Math.sin(t * w.fx * 16 + w.ph)) * W, y: (w.ay + 0.12 * Math.cos(t * w.fy * 16 + w.ph)) * H };
    }

    /* height and gradient of the surface at (x, y); wells are negative, so descent finds them */
    function field(x, y, pos) {
      var f = 0, gx = 0, gy = 0;
      for (var i = 0; i < wells.length; i++) {
        var w = wells[i], c = pos[i], dx = x - c.x, dy = y - c.y, s2 = w.s * w.s;
        var g = -w.d * Math.exp(-(dx * dx + dy * dy) / (2 * s2));
        f += g; gx += -g * dx / s2; gy += -g * dy / s2;
      }
      if (mouse.on > 0.01) {
        var mdx = x - mouse.x, mdy = y - mouse.y, ms2 = 160 * 160;
        var mg = -1.1 * mouse.on * Math.exp(-(mdx * mdx + mdy * mdy) / (2 * ms2));
        f += mg; gx += -mg * mdx / ms2; gy += -mg * mdy / ms2;
      }
      return { f: f, gx: gx, gy: gy };
    }

    function frame(dtSteps) {
      t += dtSteps;
      ctx.clearRect(0, 0, W, H);
      var pos = wells.map(wellPos);

      /* dots: brighter = lower loss */
      for (var y = GAP / 2; y < H; y += GAP) {
        for (var x = GAP / 2; x < W; x += GAP) {
          var v = -field(x, y, pos).f;            /* 0 … ~1.4 */
          var c = Math.min(1, v), a = 0.045 + Math.pow(c, 1.4) * 0.5;
          var r = 1 + c * 1.5;
          ctx.fillStyle = "rgba(" + ACC + "," + a.toFixed(3) + ")";
          ctx.fillRect(x - r / 2, y - r / 2, r, r);
        }
      }

      /* optimisers: SGD with momentum and a little noise */
      for (var i = 0; i < parts.length; i++) {
        var p = parts[i];
        if (!reduceMotion) {
          var g = field(p.x, p.y, pos);
          p.vx = 0.92 * p.vx - 900 * g.gx + (Math.random() - 0.5) * 0.25;
          p.vy = 0.92 * p.vy - 900 * g.gy + (Math.random() - 0.5) * 0.25;
          var sp = Math.hypot(p.vx, p.vy);
          if (sp > 3.2) { p.vx *= 3.2 / sp; p.vy *= 3.2 / sp; }
          p.x += p.vx; p.y += p.vy; p.age++;
          p.trail.push(p.x, p.y);
          if (p.trail.length > 220) p.trail.splice(0, 2);
          p.still = sp < 0.6 ? p.still + 1 : 0;
          if (p.still > 60 || p.age > p.life || p.x < -60 || p.y < -60 || p.x > W + 60 || p.y > H + 60) spawn(p);
        }
        var tr = p.trail, n = tr.length / 2;
        var fade = reduceMotion ? 1 : Math.max(0, Math.min(1, p.age / 40, (p.life - p.age) / 60));
        for (var k = 1; k < n; k++) {
          ctx.strokeStyle = "rgba(" + ACC + "," + (0.75 * fade * k / n).toFixed(3) + ")";
          ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(tr[2 * k - 2], tr[2 * k - 1]); ctx.lineTo(tr[2 * k], tr[2 * k + 1]); ctx.stroke();
        }
        ctx.fillStyle = "rgba(" + AMB + "," + (0.9 * fade).toFixed(3) + ")";
        ctx.beginPath(); ctx.arc(p.x, p.y, 2.8, 0, 6.2832); ctx.fill();
      }
    }

    var last = 0;
    function loop(ts) {
      if (!running) return;
      var steps = last ? Math.min(3, (ts - last) / 16.7) : 1; last = ts;
      mouse.on += ((mouse.x > -1e3 ? 1 : 0) - mouse.on) * 0.05;
      frame(steps);
      requestAnimationFrame(loop);
    }
    function start() { if (!running && !reduceMotion && !document.hidden) { running = true; last = 0; requestAnimationFrame(loop); } }
    function stop() { running = false; }

    setup();
    if (reduceMotion) { /* a still landscape with short trails */
      frame(0);
    } else start();

    var rt;
    window.addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(function () { setup(); if (reduceMotion) frame(0); }, 150); });
    document.addEventListener("visibilitychange", function () { document.hidden ? stop() : start(); });
    window.addEventListener("pointermove", function (e) { if (e.pointerType === "mouse") { mouse.x = e.clientX; mouse.y = e.clientY; } }, { passive: true });
    document.addEventListener("mouseleave", function () { mouse.x = -1e4; mouse.y = -1e4; });
  })();

  /* ── Tabs: an underline that slides to the active tab ── */
  (function () {
    var bar = document.querySelector(".tabs");
    if (!bar) return;
    var ink = document.createElement("span");
    ink.className = "tabs__ink"; ink.setAttribute("aria-hidden", "true");
    bar.appendChild(ink);
    function place() {
      var a = bar.querySelector("a.is-active");
      if (!a) { ink.style.opacity = 0; return; }
      ink.style.opacity = 1;
      ink.style.width = a.offsetWidth + "px";
      ink.style.transform = "translateX(" + a.offsetLeft + "px)";
    }
    window.addEventListener("tabchange", function () { requestAnimationFrame(place); });
    window.addEventListener("resize", place);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(place);
  })();

  /* ── Tab change: headings decode, then the panel's items rise in one after another ── */
  var glyphs = "∑∂∇σμλπ01<>/=+*#";
  function scramble(node) {
    if (reduceMotion || !node) return;
    var target = node.textContent, frame = 0, total = 16;
    if (node._scr) cancelAnimationFrame(node._scr);
    (function step() {
      var out = "";
      for (var i = 0; i < target.length; i++) {
        var ch = target[i];
        out += ch === " " || frame >= Math.floor((i / target.length) * total * 0.8) + 3 ? ch : glyphs[Math.floor(Math.random() * glyphs.length)];
      }
      node.textContent = out;
      if (++frame <= total) node._scr = requestAnimationFrame(function () { setTimeout(step, 24); });
      else node.textContent = target;
    })();
  }

  var REVEAL = [".hero__photo", ".name", ".focus", ".sub", ".links a", ".sim", ".about p",
    ".skills > div", ".cp li", ".cp__note", ".proj", ".item", ".contact li", ".pager"].join(",");

  window.addEventListener("tabchange", function (e) {
    var panels = document.querySelectorAll('[data-panel="' + e.detail.id + '"]');
    var i = 0;
    panels.forEach(function (panel) {
      var h = panel.querySelector("h2");
      if (h) { var txt = h.lastChild; if (txt && txt.nodeType === 3) { var s = document.createElement("span"); s.textContent = txt.textContent; h.replaceChild(s, txt); txt = s; } if (h.lastChild) scramble(h.lastChild); }
      if (reduceMotion) return;
      panel.querySelectorAll(REVEAL).forEach(function (n) {
        n.classList.remove("rv");
        void n.offsetWidth; /* restart the animation */
        n.style.setProperty("--d", Math.min(i++, 14) * 55 + "ms");
        n.classList.add("rv");
      });
    });
  });
})();
