(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }

  /* ── Name: scrambles for a moment, then settles (skipped with reduced motion) ── */
  (function () {
    var h = document.getElementById("hero-name");
    if (!h || reduceMotion) return;
    var target = h.textContent, glyphs = "∑∂∇σμλπ01<>/=+*#$%";
    function run() {
      var frame = 0, total = 22;
      var span = document.createElement("span");
      span.setAttribute("aria-hidden", "true");
      h.textContent = ""; h.appendChild(span);
      (function step() {
        var out = "";
        for (var i = 0; i < target.length; i++) {
          var ch = target[i];
          var settleAt = Math.floor((i / target.length) * total * 0.8) + 4;
          if (ch === " " || frame >= settleAt) out += ch;
          else out += glyphs[Math.floor(Math.random() * glyphs.length)];
        }
        span.textContent = out;
        if (++frame <= total) requestAnimationFrame(function () { setTimeout(step, 28); });
        else h.textContent = target;
      })();
    }
    run();
    h.addEventListener("mouseenter", function () { if (h.textContent === target) run(); });
  })();

  /* ── Hero animation: Monte Carlo price paths + a training-loss curve ──
     Purely illustrative: random numbers, regenerated every run. */
  (function () {
    var canvas = document.getElementById("sim");
    if (!canvas || !canvas.getContext) return;
    var ctx = canvas.getContext("2d");
    var css = getComputedStyle(document.documentElement);
    function tok(n) { return css.getPropertyValue(n).trim(); }
    var C = { accent: tok("--accent"), amber: tok("--amber"), dim: tok("--dim"), line: tok("--line"), ink: tok("--ink") };
    var MONO = "JetBrains Mono, ui-monospace, Menlo, Consolas, monospace";

    var N = 24, S = 140, EPOCHS = 100, MA = 15;
    var paths, train, val, lo, hi, t = 0, hold = 0, W = 0, H = 0, running = false, visible = true;

    function gauss() { var u = 1 - Math.random(), v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }

    function generate() {
      var mu = 0.06, sigma = 0.32, dt = 1 / S;
      paths = []; lo = Infinity; hi = -Infinity;
      for (var p = 0; p < N; p++) {
        var x = 100, row = [x];
        for (var s = 1; s <= S; s++) {
          x *= Math.exp((mu - sigma * sigma / 2) * dt + sigma * Math.sqrt(dt) * gauss());
          row.push(x);
          if (x < lo) lo = x; if (x > hi) hi = x;
        }
        paths.push(row);
      }
      var pad = (hi - lo) * 0.08; lo -= pad; hi += pad;
      train = []; val = [];
      var noise = 0;
      for (var e = 0; e <= EPOCHS; e++) {
        noise = noise * 0.6 + gauss() * 0.02;
        train.push(0.06 + 1.05 * Math.exp(-e / 17) + noise);
        val.push(0.13 + 0.98 * Math.exp(-e / 15) + 0.0009 * Math.max(0, e - 60) + noise * 0.7 + gauss() * 0.012);
      }
    }

    function resize() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = canvas.clientWidth; H = canvas.clientHeight;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function label(text, x, y, color, align) {
      ctx.font = "10.5px " + MONO; ctx.fillStyle = color; ctx.textAlign = align || "left"; ctx.fillText(text, x, y);
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      var padL = 16, padR = 16, histW = Math.min(56, W * 0.14);
      var top = 34, split = Math.round(H * 0.6), bTop = split + 34, bBot = H - 16;
      var pW = W - padL - padR - histW - 10;
      var step = Math.min(S, Math.floor(t));

      /* top panel: price paths */
      label("MONTE CARLO · " + N + " GBM PATHS", padL, 20, C.dim);
      label("t = " + (step / S).toFixed(2), W - padR, 20, C.dim, "right");
      function X(s) { return padL + (s / S) * pW; }
      function Y(v) { return top + (1 - (v - lo) / (hi - lo)) * (split - top - 8); }

      ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.setLineDash([2, 4]);
      ctx.beginPath(); ctx.moveTo(padL, Y(100)); ctx.lineTo(padL + pW, Y(100)); ctx.stroke(); ctx.setLineDash([]);

      ctx.lineWidth = 1;
      for (var p = 1; p < N; p++) {
        ctx.strokeStyle = "rgba(79, 209, 197, 0.22)";
        ctx.beginPath();
        for (var s = 0; s <= step; s++) { var x = X(s), y = Y(paths[p][s]); s ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
        ctx.stroke();
      }
      ctx.strokeStyle = C.accent; ctx.lineWidth = 1.6; ctx.beginPath();
      for (s = 0; s <= step; s++) { x = X(s); y = Y(paths[0][s]); s ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.stroke();
      if (step >= MA) {
        ctx.strokeStyle = C.amber; ctx.lineWidth = 1.4; ctx.beginPath();
        for (s = MA; s <= step; s++) {
          var sum = 0; for (var k = s - MA + 1; k <= s; k++) sum += paths[0][k];
          x = X(s); y = Y(sum / MA); s > MA ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.stroke();
      }

      /* histogram of current values across paths */
      var bins = 12, counts = new Array(bins).fill(0), max = 1;
      for (p = 0; p < N; p++) {
        var b = Math.floor((paths[p][step] - lo) / (hi - lo) * bins);
        b = Math.max(0, Math.min(bins - 1, b)); counts[b]++; if (counts[b] > max) max = counts[b];
      }
      var hx = W - padR - histW, bh = (split - top - 8) / bins;
      ctx.fillStyle = "rgba(79, 209, 197, 0.55)";
      for (b = 0; b < bins; b++) {
        if (!counts[b]) continue;
        var by = top + (bins - 1 - b) * bh;
        ctx.fillRect(hx, by + 1, (counts[b] / max) * histW, bh - 2);
      }

      /* divider */
      ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, split + 8.5); ctx.lineTo(W, split + 8.5); ctx.stroke();

      /* bottom panel: loss curves */
      var ep = Math.round((step / S) * EPOCHS);
      label((W < 440 ? "LOSS · EPOCH " : "TRAINING LOSS · EPOCH ") + ep, padL, split + 26, C.dim);
      var bW = W - padL - padR;
      function LX(e) { return padL + (e / EPOCHS) * bW; }
      function LY(v) { return bTop + (1 - Math.min(1.25, v) / 1.25) * (bBot - bTop); }
      function curve(arr, color, dash) {
        ctx.strokeStyle = color; ctx.lineWidth = 1.5; ctx.setLineDash(dash || []); ctx.beginPath();
        for (var e = 0; e <= ep; e++) { var xx = LX(e), yy = LY(arr[e]); e ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy); }
        ctx.stroke(); ctx.setLineDash([]);
      }
      curve(val, C.amber, [4, 3]);
      curve(train, C.accent);
      label("train " + train[ep].toFixed(3), W - padR, split + 26, C.accent, "right");
      label("val " + val[ep].toFixed(3), W - padR - 92, split + 26, C.amber, "right");
    }

    function frame() {
      if (!running) return;
      if (t < S) t += 0.55;
      else if (++hold > 110) { hold = 0; t = 0; generate(); }
      draw();
      requestAnimationFrame(frame);
    }
    function start() { if (!running && visible && !document.hidden && !reduceMotion) { running = true; requestAnimationFrame(frame); } }
    function stop() { running = false; }

    generate(); resize();
    if (reduceMotion) { t = S; draw(); }
    else { draw(); start(); }

    /* the canvas sits in the About tab: size it again whenever it becomes visible */
    function refit() { if (canvas.clientWidth) { resize(); draw(); } }
    window.addEventListener("resize", refit);
    window.addEventListener("tabchange", refit);
    document.addEventListener("visibilitychange", function () { document.hidden ? stop() : start(); });
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (es) { visible = es[0].isIntersecting; if (visible) { refit(); start(); } else stop(); }).observe(canvas);
    }
  })();

  /* ── Tabs: show one section at a time. The URL hash (#skills, #cp…) picks the tab,
     so links, refresh and the back button all work. Without JS the page simply scrolls. ── */
  var wins = Array.prototype.slice.call(document.querySelectorAll("[data-win]"));
  var tabIds = wins.map(function (a) { return a.getAttribute("href").slice(1); });
  var panels = Array.prototype.slice.call(document.querySelectorAll("[data-panel]"));
  var current = null;

  /* "next / previous" links at the bottom of each tab */
  tabIds.forEach(function (id, i) {
    var sec = document.getElementById(id);
    var pager = el("nav", "pager"); pager.setAttribute("aria-label", "More sections");
    if (i > 0) { var p = el("a", "prev", "← " + wins[i - 1].textContent); p.href = "#" + tabIds[i - 1]; pager.appendChild(p); }
    if (i < tabIds.length - 1) { var n = el("a", "next", wins[i + 1].textContent + " →"); n.href = "#" + tabIds[i + 1]; pager.appendChild(n); }
    sec.querySelector(".wrap").appendChild(pager);
  });

  function showTab(id, focus) {
    if (tabIds.indexOf(id) === -1) id = tabIds[0];
    var changed = id !== current; current = id;
    panels.forEach(function (p) { p.classList.toggle("is-shown", p.dataset.panel === id); });
    wins.forEach(function (a, i) {
      var on = tabIds[i] === id;
      a.classList.toggle("is-active", on);
      if (on) {
        a.setAttribute("aria-current", "page");
        var bar = a.parentNode; /* on phones the tab row scrolls sideways: keep the active tab in view */
        if (bar.scrollWidth > bar.clientWidth) bar.scrollLeft = a.offsetLeft - (bar.clientWidth - a.offsetWidth) / 2;
      } else a.removeAttribute("aria-current");
    });
    if (changed) {
      window.scrollTo({ top: 0, behavior: "instant" });
      window.dispatchEvent(new CustomEvent("tabchange", { detail: { id: id } }));
      if (focus) { var h = document.querySelector('[data-panel="' + id + '"] h1, #' + id + " h2"); if (h) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); } }
    }
  }
  /* other hashes (e.g. the "skip to content" link) leave the current tab alone */
  function fromHash() { var h = location.hash.slice(1); return h === "top" ? tabIds[0] : tabIds.indexOf(h) !== -1 ? h : null; }
  window.addEventListener("hashchange", function () { var id = fromHash(); if (id) showTab(id, true); });
  showTab(fromHash() || tabIds[0], false);

  function goTo(id) {
    if (id === "top") id = tabIds[0];
    if (location.hash === "#" + id) showTab(id, true); else location.hash = id;
  }

  /* ← → switch tabs when nothing is being typed into */
  document.addEventListener("keydown", function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey || !palette.hidden) return;
    if (/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || "")) return;
    var i = tabIds.indexOf(current);
    if (e.key === "ArrowRight" && i < tabIds.length - 1) goTo(tabIds[i + 1]);
    else if (e.key === "ArrowLeft" && i > 0) goTo(tabIds[i - 1]);
  });

  document.querySelectorAll("[data-mod]").forEach(function (k) { k.textContent = isMac ? "⌘" : "Ctrl"; });

  /* ── CP ratings ──
     Saved values come from assets/data/ratings.js (written by tools/update_ratings.py).
     Codeforces allows browser requests, so its rating is also fetched live and cached for 6 hours.
     A card shows a number only when the platform has one. */
  (function () {
    var saved = window.RATINGS || {};
    var note = document.getElementById("cp-note");
    var live = false;

    function show(platform, r) {
      var card = document.querySelector('#cp [data-platform="' + platform + '"] .rating');
      if (!card || !r || !(r.rating || r.solved)) return;
      card.textContent = "";
      var num = el("b", "num", r.rating ? String(r.rating) : String(r.solved));
      num.dataset.value = r.rating || r.solved;
      card.appendChild(num);
      if (!r.rating) card.appendChild(document.createTextNode(" solved"));
      var extra = [];
      if (r.rank) extra.push(r.rank);
      if (r.max && r.max > r.rating) extra.push("max " + r.max);
      if (extra.length) card.appendChild(el("small", "", extra.join(" · ")));
      card.hidden = false;
      updateNote();
      if (current === "cp") countUp(num);
    }
    /* numbers roll up from 0 each time the CP tab opens */
    function countUp(n) {
      var to = +n.dataset.value, t0 = performance.now(), run = (n._run || 0) + 1;
      n._run = run;
      if (reduceMotion || !to) { n.textContent = to; return; }
      (function tick() {
        if (n._run !== run) return; /* a newer count started */
        var k = Math.min(1, (performance.now() - t0) / 1100), e = 1 - Math.pow(1 - k, 4);
        n.textContent = Math.round(to * e);
        if (k < 1) requestAnimationFrame(tick);
      })();
    }
    window.addEventListener("tabchange", function (e) {
      if (e.detail.id === "cp") document.querySelectorAll("#cp .num").forEach(countUp);
    });
    function updateNote() {
      var bits = [];
      if (live) bits.push("Codeforces rating fetched live");
      var others = document.querySelectorAll('#cp [data-platform]:not([data-platform="codeforces"]) .rating:not([hidden])').length;
      if (saved.updated && (others || !live)) bits.push((live ? "others" : "ratings") + " as of " + saved.updated);
      note.textContent = bits.join(" · ");
      note.hidden = !document.querySelector("#cp .rating:not([hidden])");
    }

    ["codeforces", "atcoder", "codechef", "leetcode"].forEach(function (p) { show(p, saved[p]); });

    var KEY = "cf-rating", MAX_AGE = 6 * 3600 * 1000;
    try {
      var cached = JSON.parse(localStorage.getItem(KEY) || "null");
      if (cached && Date.now() - cached.at < MAX_AGE) { live = true; show("codeforces", cached.r); return; }
    } catch (e) { /* storage blocked: just fetch */ }

    var handle = document.querySelector('#cp [data-platform="codeforces"] span').textContent.trim();
    fetch("https://codeforces.com/api/user.info?handles=" + encodeURIComponent(handle))
      .then(function (res) { return res.json(); })
      .then(function (d) {
        var u = d && d.status === "OK" && d.result[0];
        if (!u || !u.rating) return;
        var r = { rating: u.rating, max: u.maxRating, rank: u.rank };
        live = true; show("codeforces", r);
        try { localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), r: r })); } catch (e) {}
      })
      .catch(function () { /* offline or blocked: the saved value stays */ });
  })();

  /* ── Command palette (Ctrl+K / ⌘K) ── */
  var commands = [
    { label: "Top", hint: "name", id: "top" },
    { label: "About", hint: "section", id: "about" },
    { label: "Skills", hint: "section", id: "skills" },
    { label: "Competitive programming", hint: "section", id: "cp" },
    { label: "Projects", hint: "section", id: "projects" },
    { label: "PoRs", hint: "positions of responsibility", id: "pors" },
    { label: "Contact", hint: "section", id: "contact" }
  ];
  /* projects and CP profiles are read from the page, so editing index.html is enough */
  document.querySelectorAll("#projects .proj").forEach(function (r) { commands.push({ label: r.dataset.name, hint: "repo ↗", href: r.dataset.href }); });
  document.querySelectorAll("#cp .cp a").forEach(function (a) { commands.push({ label: a.querySelector("b").textContent, hint: a.querySelector("span").textContent + " ↗", href: a.href }); });
  document.querySelectorAll("#contact .contact a").forEach(function (a) {
    var name = a.parentNode.querySelector("span").textContent;
    commands.push({ label: name, hint: a.textContent + (a.href.indexOf("mailto:") ? " ↗" : ""), href: a.href });
  });

  var palette = document.getElementById("palette");
  var pInput = document.getElementById("palette-input");
  var pList = document.getElementById("palette-list");
  var pItems = [], pSel = 0, lastFocus = null;

  function renderPalette() {
    var q = pInput.value.trim().toLowerCase();
    pItems = commands.filter(function (c) { return !q || (c.label + " " + c.hint).toLowerCase().indexOf(q) !== -1; });
    pSel = Math.min(pSel, Math.max(0, pItems.length - 1));
    pList.innerHTML = "";
    if (!pItems.length) { pList.appendChild(el("li", "", "no match")); pInput.removeAttribute("aria-activedescendant"); return; }
    pItems.forEach(function (c, i) {
      var li = el("li"); li.id = "pc-" + i; li.setAttribute("role", "option"); li.setAttribute("aria-selected", String(i === pSel));
      li.appendChild(el("span", "", c.label)); li.appendChild(el("small", "", c.hint));
      li.addEventListener("mousemove", function () { if (pSel !== i) { pSel = i; renderPalette(); } });
      li.addEventListener("click", function () { runCommand(c); });
      pList.appendChild(li);
    });
    pInput.setAttribute("aria-activedescendant", "pc-" + pSel);
  }
  function openPalette() { lastFocus = document.activeElement; palette.hidden = false; pInput.value = ""; pSel = 0; renderPalette(); pInput.focus(); }
  function closePalette(restore) { palette.hidden = true; if (restore !== false && lastFocus && lastFocus.focus) lastFocus.focus(); }
  function open(href) { if (href.indexOf("mailto:") === 0) location.href = href; else window.open(href, "_blank", "noopener"); }
  function runCommand(c) { closePalette(false); if (c.id) goTo(c.id); else if (c.href) open(c.href); }

  pInput.addEventListener("input", function () { pSel = 0; renderPalette(); });
  pInput.addEventListener("keydown", function (e) {
    if (e.key === "ArrowDown") { e.preventDefault(); pSel = (pSel + 1) % Math.max(1, pItems.length); renderPalette(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); pSel = (pSel - 1 + pItems.length) % Math.max(1, pItems.length); renderPalette(); }
    else if (e.key === "Enter") { e.preventDefault(); if (pItems[pSel]) runCommand(pItems[pSel]); }
    else if (e.key === "Tab") e.preventDefault();
  });
  palette.addEventListener("mousedown", function (e) { if (e.target === palette) closePalette(); });
  document.querySelectorAll("[data-open-palette]").forEach(function (b) { b.addEventListener("click", openPalette); });

  document.addEventListener("keydown", function (e) {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); palette.hidden ? openPalette() : closePalette(); }
    else if (e.key === "Escape" && !palette.hidden) closePalette();
  });
})();
