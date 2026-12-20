/**
 * "Crew build" intro (home hero and About page header).
 *
 * A small crew of labelled cursors flies in and assembles the section marked
 * [data-build-root]: the headline
 * is typed out letter by letter with a caret, layout guides draw in, each element gets a bounding box with its dimensions, and a progress
 * pill counts layers as they land. Plays on every visit to a page that arms it
 * (the pill skips it) and never for prefers-reduced-motion.
 *
 * Performance: cursor paths are precomputed and run on the compositor via the
 * Web Animations API (transform/opacity only). The only per-frame JS is the
 * progress counter, and everything is removed from the DOM when the build ends.
 */
(function () {
  "use strict";

  var root = document.documentElement;
  var section = document.querySelector("[data-build-root]") || document.querySelector(".hero-section");

  if (!root.classList.contains("hb-armed")) return;
  if (!section || !Element.prototype.animate) return disarm();

  root.classList.add("hb-running");

  var CREW = [
    ["Lia", "Type", "#c51527"],
    ["Paolo", "Layout", "#181e74"],
    ["Bea", "Copy", "#e8590c"],
    ["Migs", "Brand", "#0f9d8a"],
    ["Ana", "Photo", "#7c3aed"],
    ["Rafa", "Motion", "#db2777"],
    ["Jo", "Grid", "#2563eb"],
    ["Kim", "Ads", "#b45309"],
    ["Nico", "Dev", "#16a34a"],
    ["Tess", "SEO", "#0891b2"],
    ["Gab", "QA", "#9333ea"],
    ["Mae", "Colour", "#be123c"]
  ];

  var CURSOR_SVG =
    '<svg viewBox="0 0 16 18" aria-hidden="true"><path d="M1 1l13.5 7.2-6.1 1.5-3.1 5.8z" fill="currentColor" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/></svg>';

  var targets = Array.prototype.slice.call(section.querySelectorAll("[data-build]"));
  var contentBlock = section.querySelector("[data-build-content]") || section.querySelector(".hero-content");
  // The build replaces the generic scroll reveal inside this section.
  Array.prototype.forEach.call(section.querySelectorAll(".reveal"), function (el) { el.classList.add("active"); });

  var layer, pill, counterEl, barEl, labelEl;
  var animations = [];
  var timers = [];
  var rafId = 0;
  var finished = false;
  var typed = [];

  var TYPE_START = 420; // first letter of the headline
  var TYPE_MS = 42; // per letter
  var LINE_PAUSE = 160; // between headline lines

  // Only worth playing if the section is actually on screen.
  if (section.getBoundingClientRect().bottom < 80 || window.scrollY > window.innerHeight * 0.5) {
    return teardown(true);
  }

  // Wait (briefly) for fonts and the portrait so the measured boxes are right.
  var img = section.querySelector('[data-build-tag="Image"] img');
  var waits = [];
  if (document.fonts && document.fonts.ready) waits.push(document.fonts.ready);
  if (img && img.decode && !img.complete) waits.push(img.decode().catch(function () {}));
  Promise.race([
    Promise.all(waits),
    new Promise(function (r) { setTimeout(r, 400); })
  ]).then(start, start);

  function start() {
    if (finished) return;

    var mobile = window.innerWidth <= 992;
    var crewSize = mobile ? 7 : CREW.length;
    var sRect = section.getBoundingClientRect();
    var W = sRect.width;
    var H = sRect.height;

    function rectOf(el) {
      var r = el.getBoundingClientRect();
      if (r.height < 4 && el.parentElement) r = el.parentElement.getBoundingClientRect();
      return { x: r.left - sRect.left, y: r.top - sRect.top, w: r.width, h: r.height };
    }

    layer = document.createElement("div");
    layer.className = "hb-layer";
    layer.setAttribute("aria-hidden", "true");

    // ---- Tasks: one per element to build, staggered top to bottom ----
    var tasks = [];
    var textIndex = 0;
    var buttonIndex = 0;
    var typeAt = TYPE_START;
    targets.forEach(function (el) {
      var tag = el.getAttribute("data-build-tag") || "Layer";
      var kind = tag === "Image" ? "image" : tag === "Button" ? "button" : "text";
      if (kind === "text" && el.classList.contains("hb-line")) kind = "type";
      var t;
      var box0 = el.getBoundingClientRect();
      if (kind === "type") {
        // Headline lines are typed one after another, letter by letter.
        var chars = (el.textContent || "").length;
        t = { start: typeAt - 240, reveal: typeAt, wipe: chars * TYPE_MS, crew: 1 };
        typeAt = t.reveal + t.wipe + LINE_PAUSE;
      } else if (kind === "image") {
        // Small images (like the About avatar) only need a couple of hands.
        t = { start: 380, reveal: 1450, wipe: 1000, crew: mobile || box0.width < 240 ? 2 : 4 };
      } else if (kind === "button") {
        t = { start: 1450 + buttonIndex * 170, reveal: 0, wipe: 450, crew: 1 };
        t.reveal = t.start + 260;
        buttonIndex++;
      } else {
        // Body copy wipes in while the last headline line is being typed.
        t = { start: Math.max(260 + textIndex * 300, typeAt - 900), reveal: 0, wipe: 700, crew: 2 };
        t.reveal = t.start + 240;
        textIndex++;
      }
      t.el = el;
      t.kind = kind;
      t.tag = tag;
      t.rect = rectOf(el);
      t.end = t.reveal + t.wipe;
      t.layers = kind === "image" ? 64 : kind === "button" ? 14 : Math.max(8, (el.textContent || "").trim().length);
      if (kind === "type") prepareTyping(t);
      tasks.push(t);
    });
    tasks.sort(function (a, b) { return a.start - b.start; });

    var totalLayers = tasks.reduce(function (n, t) { return n + t.layers; }, 0);
    var lastEnd = tasks.reduce(function (m, t) { return Math.max(m, t.end); }, 0);
    var FINISH = lastEnd + 350;

    // ---- Crew assignment: greedily hand each task to whoever is free soonest ----
    var crew = CREW.slice(0, crewSize).map(function (c, i) {
      return { name: c[0], role: c[1], color: c[2], free: 0, jobs: [], i: i };
    });
    tasks.forEach(function (t) {
      var pool = crew.slice().sort(function (a, b) {
        return (a.jobs.length - b.jobs.length) || (a.free - b.free);
      });
      t.crew = pool.slice(0, Math.min(t.crew, pool.length));
      t.crew.forEach(function (c) {
        c.jobs.push(t);
        c.free = t.end;
      });
      t.color = t.crew[0].color;
    });

    // ---- Layout guides ----
    var guides = [];
    var content = contentBlock ? rectOf(contentBlock) : null;
    if (content) {
      guides.push(["v dashed", content.x - 0.5, 0]);
      guides.push(["v dashed", content.x + content.w + 0.5, 60]);
    }
    if (!mobile) {
      var photo = tasks.filter(function (t) { return t.kind === "image"; })[0];
      if (photo) guides.push(["v", photo.rect.x + photo.rect.w / 2, 120]);
    }
    tasks.forEach(function (t, i) {
      if ((t.kind === "text" || t.kind === "type") && i < 4) guides.push(["h" + (i ? "" : " dashed"), t.rect.y + t.rect.h - 0.5, 80 + i * 90]);
    });
    var btn = tasks.filter(function (t) { return t.kind === "button"; })[0];
    if (btn) guides.push(["h dashed", btn.rect.y - 0.5, 380]);

    var typed = tasks.filter(function (t) { return t.kind === "type"; });
    if (typed.length) typed[typed.length - 1].last = true;

    guides.forEach(function (g) {
      var d = document.createElement("div");
      d.className = "hb-guide " + g[0];
      if (g[0].charAt(0) === "v") d.style.left = g[1] + "px";
      else d.style.top = g[1] + "px";
      d.style.animationDelay = g[2] + "ms";
      layer.appendChild(d);
    });

    // ---- Bounding boxes ----
    tasks.forEach(function (t) {
      var box = document.createElement("div");
      box.className = "hb-box" + (t.kind === "image" ? " img" : "");
      box.style.cssText =
        "--c:" + t.color + ";left:" + t.rect.x + "px;top:" + t.rect.y + "px;width:" + t.rect.w + "px;height:" + t.rect.h + "px";
      box.innerHTML = "<i></i><i></i><i></i><i></i><b>" + t.tag + " · " + Math.round(t.rect.w) + "×" + Math.round(t.rect.h) + "</b>";
      layer.appendChild(box);
      t.box = box;

      later(t.start, function () { box.classList.add("on"); });
      if (t.kind === "type") {
        later(t.reveal, function () { t.el.classList.add("hb-built"); });
        t.chars.forEach(function (ch, n) {
          later(t.reveal + n * TYPE_MS + jitter(n), function () { typeChar(t, n); });
        });
        later(t.end, function () { t.caret.classList.add(t.last ? "blink" : "gone"); });
      } else later(t.reveal, function () {
        if (t.kind === "image") t.el.style.transitionDuration = "0.4s, 0.6s, " + t.wipe + "ms";
        t.el.classList.add("hb-built");
      });
      later(t.end + 80, function () { box.classList.add("done"); });
    });

    // ---- Cursors ----
    function rand(a, b) { return a + Math.random() * (b - a); }
    function inside(r, fx, fy) {
      return [r.x + r.w * fx, r.y + r.h * fy];
    }

    crew.forEach(function (c) {
      var el = document.createElement("div");
      el.className = "hb-cursor";
      el.style.cssText = "--c:" + c.color + ";color:" + c.color;
      el.innerHTML = CURSOR_SVG + "<span>" + c.name + "<em>" + c.role + "</em></span>";
      layer.appendChild(el);

      // Enter from the nearest side edge, somewhere along the height.
      var fromLeft = c.i % 2 === 0;
      var frames = [];
      var t0 = rand(0, 160);
      var startPt = [fromLeft ? -80 : W + 40, rand(H * 0.1, H * 0.9)];
      frames.push({ t: 0, p: startPt, o: 0 });
      frames.push({ t: t0, p: startPt, o: 0 });

      var last = startPt;
      c.jobs.forEach(function (job, n) {
        var r = job.rect;
        var arrive = Math.max(job.start + rand(-60, 90), frames[frames.length - 1].t + 260);
        var pts;
        if (job.kind === "text" || job.kind === "type") {
          // Sweep along the line with the wipe, like someone setting the type.
          var row = rand(0.3, 0.75);
          pts = [
            [arrive, inside(r, rand(0.02, 0.18), row)],
            [job.reveal + job.wipe * 0.9, inside(r, rand(0.8, 0.98), row + rand(-0.15, 0.15))]
          ];
        } else if (job.kind === "image") {
          pts = [
            [arrive, inside(r, rand(0.2, 0.8), rand(0.35, 0.8))],
            [job.reveal, inside(r, rand(0.2, 0.8), rand(0.25, 0.7))],
            [job.end, inside(r, rand(0.15, 0.85), rand(0.15, 0.5))]
          ];
        } else {
          pts = [
            [arrive, inside(r, rand(0.55, 0.85), rand(0.45, 0.8))],
            [job.end, inside(r, rand(0.3, 0.7), rand(0.4, 0.75))]
          ];
        }
        pts.forEach(function (p) {
          frames.push({ t: Math.max(p[0], frames[frames.length - 1].t + 120), p: p[1], o: 1 });
        });
        last = pts[pts.length - 1][1];
      });

      if (!c.jobs.length) {
        // Spare hands wander toward the middle and hover.
        last = [rand(W * 0.3, W * 0.7), rand(H * 0.3, H * 0.7)];
        frames.push({ t: 600, p: last, o: 1 });
      }

      var holdUntil = Math.max(frames[frames.length - 1].t + 120, FINISH - rand(0, 250));
      var drift = [last[0] + rand(-24, 24), last[1] + rand(10, 30)];
      frames.push({ t: holdUntil, p: drift, o: 1 });
      frames.push({ t: holdUntil + 320, p: drift, o: 0 });

      var total = frames[frames.length - 1].t;
      var keyframes = frames.map(function (f) {
        return {
          offset: Math.min(1, f.t / total),
          transform: "translate3d(" + f.p[0].toFixed(1) + "px," + f.p[1].toFixed(1) + "px,0)",
          opacity: f.o,
          easing: "cubic-bezier(0.45, 0, 0.2, 1)"
        };
      });
      // Offsets must be non-decreasing.
      for (var k = 1; k < keyframes.length; k++) {
        if (keyframes[k].offset < keyframes[k - 1].offset) keyframes[k].offset = keyframes[k - 1].offset;
      }
      animations.push(el.animate(keyframes, { duration: total, fill: "forwards" }));
    });

    section.appendChild(layer);

    // ---- Progress pill ----
    pill = document.createElement("button");
    pill.type = "button";
    pill.className = "hb-pill";
    pill.setAttribute("aria-label", "Skip intro animation");
    pill.innerHTML =
      '<span class="dot"></span><span class="lbl"><span class="hb-count">' + crewSize + " crew · 0/" + totalLayers +
      ' layers</span></span><span class="bar"><i></i></span><span class="skip">Skip</span>';
    document.body.appendChild(pill);
    counterEl = pill.querySelector(".hb-count");
    barEl = pill.querySelector(".bar i");
    labelEl = pill.querySelector(".skip");
    pill.addEventListener("click", function () { teardown(false); });

    var t0 = performance.now();
    var lastShown = -1;
    function tick(now) {
      var t = now - t0;
      var done = 0;
      tasks.forEach(function (task) {
        var p = (t - task.start) / (task.end - task.start);
        done += task.layers * Math.max(0, Math.min(1, p));
      });
      var n = Math.round(done);
      if (n !== lastShown) {
        lastShown = n;
        counterEl.textContent = crewSize + " crew · " + n + "/" + totalLayers + " layers";
        barEl.style.transform = "scaleX(" + (n / totalLayers).toFixed(3) + ")";
      }
      if (t < lastEnd) rafId = requestAnimationFrame(tick);
    }
    rafId = requestAnimationFrame(tick);

    later(lastEnd + 40, function () {
      pill.classList.add("complete");
      counterEl.textContent = "Shipped · " + totalLayers + "/" + totalLayers + " layers";
      barEl.style.transform = "scaleX(1)";
      labelEl.textContent = "✓";
    });
    later(FINISH + 600, function () { teardown(false); });

    window.addEventListener("resize", onResize);
  }

  // ---- Typewriter headline ----
  // Each headline line is split into per-letter spans (hidden but still taking up
  // space, so nothing reflows) with a caret that walks along as letters appear.
  // The original text is put back when the build ends.
  function prepareTyping(t) {
    var el = t.el;
    var text = el.textContent;
    typed.push([el, el.innerHTML]);
    el.setAttribute("aria-label", text);
    el.textContent = "";
    t.chars = [];
    for (var i = 0; i < text.length; i++) {
      var s = document.createElement("span");
      s.className = "hb-ch";
      s.setAttribute("aria-hidden", "true");
      s.textContent = text.charAt(i);
      el.appendChild(s);
      t.chars.push(s);
    }
    t.caret = document.createElement("span");
    t.caret.className = "hb-caret";
    t.caret.setAttribute("aria-hidden", "true");
    el.insertBefore(t.caret, el.firstChild);
  }

  function typeChar(t, n) {
    var ch = t.chars[n];
    ch.classList.add("on");
    ch.parentNode.insertBefore(t.caret, ch.nextSibling);
  }

  // A little unevenness so it reads as typing rather than a ticker.
  function jitter(n) {
    return n === 0 ? 0 : Math.round((Math.sin(n * 12.9898) * 43758.5453 % 1) * TYPE_MS * 0.35);
  }

  var startWidth = window.innerWidth;
  function onResize() {
    // Mobile URL bars change height constantly; only bail on a real width change.
    if (Math.abs(window.innerWidth - startWidth) > 40) teardown(false);
  }

  function later(ms, fn) {
    timers.push(setTimeout(function () { if (!finished) fn(); }, ms));
  }

  function teardown(immediate) {
    if (finished) return;
    finished = true;
    timers.forEach(clearTimeout);
    cancelAnimationFrame(rafId);
    window.removeEventListener("resize", onResize);
    targets.forEach(function (el) { el.classList.add("hb-built"); });
    typed.forEach(function (pair) {
      Array.prototype.forEach.call(pair[0].querySelectorAll(".hb-ch"), function (c) { c.classList.add("on"); });
      var caret = pair[0].querySelector(".hb-caret");
      if (caret) caret.remove();
    });

    var cleanup = function () {
      animations.forEach(function (a) { a.cancel(); });
      if (layer) layer.remove();
      if (pill) pill.remove();
      root.classList.remove("hb-running", "hb-armed");
      typed.forEach(function (pair) {
        pair[0].innerHTML = pair[1];
        pair[0].removeAttribute("aria-label");
      });
      targets.forEach(function (el) {
        el.classList.remove("hb-built");
        el.style.transitionDuration = "";
      });
    };

    if (immediate || !layer) return cleanup();
    layer.classList.add("hb-out");
    if (pill) pill.classList.add("hb-out");
    setTimeout(cleanup, 700);
  }

  function disarm() {
    root.classList.remove("hb-armed");
  }
})();
