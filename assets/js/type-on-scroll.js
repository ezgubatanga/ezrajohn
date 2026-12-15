/**
 * Scroll-triggered typing for section titles.
 *
 * Mark a heading with data-type-scroll (optionally "Name|Role|colour|label ink"). When it scrolls into view, one crew cursor
 * (the same style as the hero build) flies in, lands at the start of the title and
 * types it out letter by letter with a caret, then drifts off. Letters keep their
 * space while hidden so nothing reflows, and the original markup is put back when
 * the typing is done. Skipped for prefers-reduced-motion and for titles that are
 * already on screen (or scrolled past) when the page loads.
 */
(function () {
  "use strict";

  if (!("IntersectionObserver" in window)) return;
  if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  var TYPE_MS = 55; // per letter
  var FLY_MS = 750; // cursor flight to the title
  var CURSOR_SVG =
    '<svg viewBox="0 0 16 18" aria-hidden="true"><path d="M1 1l13.5 7.2-6.1 1.5-3.1 5.8z" fill="currentColor" style="stroke:var(--ink,#fff)" stroke-width="1.4" stroke-linejoin="round"/></svg>';

  var titles = Array.prototype.slice.call(document.querySelectorAll("[data-type-scroll]"));
  if (!titles.length) return;

  var pending = titles.filter(function (el) {
    // Only animate titles that are still below the fold.
    return el.getBoundingClientRect().top > window.innerHeight * 0.85;
  }).map(prepare);

  if (!pending.length) return;

  var observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;
      observer.unobserve(entry.target);
      var job = pending.filter(function (j) { return j.el === entry.target; })[0];
      if (job) play(job);
    });
  }, { threshold: 1, rootMargin: "0px 0px -18% 0px" });

  pending.forEach(function (job) { observer.observe(job.el); });

  function prepare(el) {
    var html = el.innerHTML;
    var text = el.textContent.replace(/\s+/g, " ").trim();
    el.setAttribute("aria-label", text);
    el.textContent = "";
    var chars = [];
    for (var i = 0; i < text.length; i++) {
      var s = document.createElement("span");
      s.className = "hb-ch";
      s.setAttribute("aria-hidden", "true");
      s.textContent = text.charAt(i);
      el.appendChild(s);
      chars.push(s);
    }
    var caret = document.createElement("span");
    caret.className = "hb-caret ts-wait";
    caret.setAttribute("aria-hidden", "true");
    el.insertBefore(caret, el.firstChild);
    return { el: el, html: html, chars: chars, caret: caret };
  }

  function play(job) {
    var el = job.el;
    var host = el.closest("section") || el.parentElement;
    if (getComputedStyle(host).position === "static") host.style.position = "relative";

    var layer = document.createElement("div");
    layer.className = "hb-layer";
    layer.setAttribute("aria-hidden", "true");
    var cursor = document.createElement("div");
    cursor.className = "hb-cursor ts-cursor";
    // data-type-scroll="Name|Role|cursor colour|label text colour", picked per section
    // so the cursor stands out from that section's background.
    var cfg = (el.getAttribute("data-type-scroll") || "").split("|");
    var name = cfg[0] || "Lia";
    var role = cfg[1] || "Type";
    var color = cfg[2] || "#c51527";
    var ink = cfg[3] || "#fff";
    cursor.style.cssText = "--c:" + color + ";--ink:" + ink + ";color:" + color + ";opacity:0";
    cursor.innerHTML = CURSOR_SVG + "<span>" + name + "<em>" + role + "</em></span>";
    layer.appendChild(cursor);
    host.appendChild(layer);

    var timers = [];
    function later(ms, fn) { timers.push(setTimeout(fn, ms)); }

    // Where the cursor tip should sit for a given letter (just after it, low on the line).
    function pointAt(span, after) {
      var h = host.getBoundingClientRect();
      var r = span.getBoundingClientRect();
      return [(after ? r.right : r.left) - h.left + 2, r.top - h.top + r.height * 0.55];
    }
    function moveTo(p) {
      cursor.style.transform = "translate3d(" + p[0].toFixed(1) + "px," + p[1].toFixed(1) + "px,0)";
    }

    // Start just off the nearer side of the section, level with the title.
    var first = pointAt(job.chars[0], false);
    var hostW = host.getBoundingClientRect().width;
    var fromLeft = first[0] < hostW / 2;
    moveTo([fromLeft ? -60 : hostW + 30, first[1] + 90]);
    cursor.getBoundingClientRect(); // commit the start position

    cursor.style.transition = "transform " + FLY_MS + "ms cubic-bezier(0.45, 0, 0.2, 1), opacity 0.3s ease";
    cursor.style.opacity = "1";
    moveTo(pointAt(job.chars[0], false));

    var t = FLY_MS + 120;
    later(t, function () {
      job.caret.classList.remove("ts-wait");
      cursor.style.transition = "transform 0.12s ease-out, opacity 0.3s ease";
    });

    job.chars.forEach(function (ch, n) {
      var wobble = n === 0 ? 0 : Math.round((Math.sin(n * 12.9898) * 43758.5453 % 1) * TYPE_MS * 0.35);
      later(t + 80 + n * TYPE_MS + wobble, function () {
        ch.classList.add("on");
        ch.parentNode.insertBefore(job.caret, ch.nextSibling);
        moveTo(pointAt(ch, true));
      });
    });

    var done = t + 80 + job.chars.length * TYPE_MS + 60;
    later(done, function () { job.caret.classList.add("blink"); });
    later(done + 700, function () {
      var p = pointAt(job.chars[job.chars.length - 1], true);
      cursor.style.transition = "transform 0.9s cubic-bezier(0.45, 0, 0.2, 1), opacity 0.5s ease 0.35s";
      moveTo([p[0] + 40, p[1] + 70]);
      cursor.style.opacity = "0";
    });
    later(done + 1900, function () {
      layer.remove();
      el.innerHTML = job.html;
      el.removeAttribute("aria-label");
    });
  }
})();
