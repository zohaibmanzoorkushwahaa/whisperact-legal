// Page motion: the sentence that becomes three rows, the pinned "How it works" story, the Roadmap's version
// counter, section reveals, scroll-linked transforms and the app recordings.
// Everything here is an enhancement. Without this file every section and story step is visible,
// each step shows its own phone, and nothing moves.
//
// Markup contract:
//   .say                         – .say-line .w words, some with data-m; .say-rows [data-m] the same words in
//                                  their rows. Pinned by CSS once .say-ready is set; the scroll moves each word.
//   .story[data-active]          – section; .story-step[data-step] items; .story-screen[data-step]
//                                  pictures in the pinned phone, .is-active and, before it, .is-past
//   .road-list [data-v]          – a release on the Roadmap, or "next"; .rail-digit columns roll to its version
//   .sky                         – the homepage's day strip; its range input sets --at and the time in .day-out
//   [data-reveal]                – fades in once ("stagger": its children, one by one; "draw": CSS animates what
//                                  is inside a Features field)
//   [data-scroll="enter"|"exit"] – receives --p from 0 to 1 while entering / leaving the viewport
//   video.clip                   – a screen recording over a still of its first frame, inside
//                                  .iphone-screen; plays while on screen (in the pinned story, while
//                                  its step is active) and gets a Pause/Play button beside its phone
// CSS owns every visual; this file only sets classes, attributes, custom properties, the .say words' transforms
// and video playback.
(function () {
  "use strict";

  var root = document.documentElement;
  var reduce = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
  var motionOK = !(reduce && reduce.matches);
  var hasIO = "IntersectionObserver" in window;

  function each(list, fn) {
    for (var i = 0; i < list.length; i++) fn(list[i], i);
  }

  // Set by initClips; the story calls it when the active step changes.
  var onStoryStep = null;

  // The step that crosses the middle of the viewport becomes active. This runs even with reduced
  // motion: switching the pinned phone's screen is content, and CSS drops the transitions.
  function initStory() {
    var story = document.querySelector(".story");
    if (!story || !hasIO) return;
    var steps = story.querySelectorAll(".story-step");
    var screens = story.querySelectorAll(".story-screen");
    if (!steps.length) return;

    function activate(n) {
      if (story.getAttribute("data-active") === n && story.classList.contains("story-ready")) return;
      story.setAttribute("data-active", n);
      each(steps, function (el) { el.classList.toggle("is-active", el.getAttribute("data-step") === n); });
      each(screens, function (el) {
        el.classList.toggle("is-active", el.getAttribute("data-step") === n);
        el.classList.toggle("is-past", +el.getAttribute("data-step") < +n);
      });
      if (onStoryStep) onStoryStep();
    }

    var observer = new IntersectionObserver(function (entries) {
      each(entries, function (entry) {
        if (entry.isIntersecting) activate(entry.target.getAttribute("data-step"));
      });
    }, { rootMargin: "-48% 0px -48% 0px", threshold: 0 });
    each(steps, function (el) { observer.observe(el); });

    activate(story.getAttribute("data-active") || "1");
    story.classList.add("story-ready");
  }

  function initReveal() {
    var items = document.querySelectorAll("[data-reveal]");
    if (!items.length || !hasIO || !motionOK) return;
    var observer = new IntersectionObserver(function (entries) {
      each(entries, function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-revealed");
        observer.unobserve(entry.target);
      });
    }, { rootMargin: "0px 0px -18% 0px", threshold: 0 });
    each(items, function (el) { observer.observe(el); });
    root.classList.add("reveal-ready");
  }

  // Scroll-linked values. Each one eases toward where the scroll says it should be, so a wheel's steps
  // come out as one movement; the loop stops once everything has arrived.
  var linked = [];
  var looping = false;
  var EASE = 0.16;

  function link(measure, write) { linked.push({ measure: measure, write: write, at: null, to: 0 }); }

  function step() {
    var vh = window.innerHeight, moving = false;
    // Read every position first, then write, so the browser lays out once per frame.
    each(linked, function (l) { l.to = Math.min(1, Math.max(0, l.measure(vh))); });
    each(linked, function (l) {
      var next = l.at === null || Math.abs(l.to - l.at) < 0.0005 ? l.to : l.at + (l.to - l.at) * EASE;
      if (next === l.at) return;
      l.at = next;
      l.write(next);
      if (next !== l.to) moving = true;
    });
    looping = moving;
    if (moving) window.requestAnimationFrame(step);
  }

  function schedule() {
    if (looping) return;
    looping = true;
    window.requestAnimationFrame(step);
  }

  function initScrollLinked() {
    if (!motionOK || !window.requestAnimationFrame) return;
    each(document.querySelectorAll("[data-scroll]"), function (el) {
      var exit = el.getAttribute("data-scroll") === "exit";
      link(function (vh) {
        var rect = el.getBoundingClientRect();
        return exit ? -rect.top / Math.max(1, rect.height) : (vh - rect.top) / Math.min(vh * 0.85, Math.max(1, rect.height));
      }, function (p) { el.style.setProperty("--p", p.toFixed(4)); });
    });
    initSay();
    if (!linked.length) return;
    step();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    root.classList.add("motion-ready");
  }

  // One memo, three items. Along the scroll: the words light up as if spoken, the three phrases take their
  // colour, the other words leave, and each phrase's words travel onto the same words in their row.
  function initSay() {
    var section = document.querySelector(".say");
    if (!section) return;
    var stage = section.querySelector(".say-stage");
    var words = section.querySelectorAll(".say-line .w");
    var rows = section.querySelectorAll(".say-row");
    var note = section.querySelector(".say-note");
    var pairs = [];
    section.classList.add("say-ready");

    each(words, function (el, i) {
      var key = el.getAttribute("data-m"), pair = { el: el, i: i, row: -1, n: 0 };
      if (key) {
        pair.target = section.querySelector('.say-rows [data-m="' + key + '"]');
        each(rows, function (row, r) { if (row.contains(pair.target)) pair.row = r; });
        each(pairs, function (other) { if (other.row === pair.row) pair.n++; });
      }
      pairs.push(pair);
    });

    function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
    function ease(v) { return v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2; }

    function measure() {
      each(pairs, function (p) { p.el.style.transform = "none"; });
      each(pairs, function (p) {
        if (!p.target) return;
        var from = p.el.getBoundingClientRect(), to = p.target.getBoundingClientRect();
        p.dx = to.left - from.left;
        p.dy = to.top - from.top;
        p.s = to.height / from.height;
      });
    }

    function write(at) {
      each(pairs, function (p) {
        var lit = 0.13 + 0.87 * clamp((at - (p.i / pairs.length) * 0.3) / 0.045);
        if (!p.target) {
          p.el.style.opacity = (lit * (1 - clamp((at - 0.4) / 0.08))).toFixed(3);
          return;
        }
        p.el.classList.toggle("is-heard", at > 0.345 + p.row * 0.022);
        var t = clamp((at - 0.47 - p.row * 0.075 - p.n * 0.012) / 0.2), e = ease(t);
        var landed = clamp((t - 0.93) / 0.07);
        p.el.style.transform = "translate3d(" + (p.dx * e).toFixed(2) + "px," + (p.dy * e).toFixed(2) + "px,0) scale(" + (1 + (p.s - 1) * e).toFixed(4) + ")";
        p.el.style.opacity = (lit * (1 - landed)).toFixed(3);
        p.target.style.opacity = landed.toFixed(3);
      });
      each(rows, function (row, r) {
        row.style.setProperty("--l", ease(clamp((at - 0.46 - r * 0.075) / 0.2)).toFixed(4));
        row.style.setProperty("--d", ease(clamp((at - 0.66 - r * 0.06) / 0.12)).toFixed(4));
      });
      if (note) note.style.setProperty("--d", clamp((at - 0.86) / 0.06).toFixed(3));
    }

    var current = 0;
    link(function (vh) {
      var rect = section.getBoundingClientRect(), pin = section.firstElementChild.offsetHeight;
      // Starts while the section is still arriving, and leaves the finished rows on screen for a moment.
      return (vh * 0.35 - rect.top) / Math.max(1, rect.height - pin + vh * 0.1);
    }, function (p) { current = p; write(p); });

    function remeasure() { measure(); write(current); }
    measure();
    window.addEventListener("resize", remeasure);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(remeasure);
    if (stage && "ResizeObserver" in window) new ResizeObserver(remeasure).observe(stage);
  }

  // "Your words, your times": drag the morning's edge, or use the arrow keys, and the sentence follows.
  function initDay() {
    var sky = document.querySelector(".sky");
    var range = sky && sky.querySelector(".sky-range");
    var out = document.querySelector(".day-out");
    if (!range || !out) return;
    function update() {
      var at = +range.value, minutes = at % 60;
      var text = Math.floor(at / 60) + ":" + (minutes < 10 ? "0" : "") + minutes + " AM";
      sky.style.setProperty("--at", at);
      out.textContent = text;
      range.setAttribute("aria-valuetext", text);
    }
    range.disabled = false;
    update();   // a reload can restore an earlier value

    // Once, as it arrives, the morning slides into place, which shows that it can. Any touch or key stops it.
    var settled = !motionOK || !hasIO || range.value !== range.defaultValue;
    range.addEventListener("input", function () { settled = true; update(); });
    each(["pointerdown", "keydown"], function (type) { range.addEventListener(type, function () { settled = true; }); });
    if (settled) return;
    var seen = new IntersectionObserver(function (entries) {
      if (!entries[entries.length - 1].isIntersecting) return;
      seen.disconnect();
      var from = 585, to = +range.defaultValue, begin = null;
      window.requestAnimationFrame(function slide(now) {
        if (settled) return;
        if (begin === null) begin = now;
        var t = Math.min(1, (now - begin) / 1300), e = 1 - Math.pow(1 - t, 3);
        range.value = Math.round(from + (to - from) * e);
        update();
        if (t < 1) window.requestAnimationFrame(slide);
      });
    }, { threshold: 0.6 });
    seen.observe(sky);
  }

  // The Roadmap: the release crossing the upper part of the screen sets the large version beside the list.
  function initReleases() {
    var rail = document.querySelector(".rail");
    var releases = document.querySelectorAll(".road-list [data-v]");
    if (!rail || !releases.length || !hasIO) return;
    var digits = rail.querySelectorAll(".rail-digit");
    var date = rail.querySelector(".rail-date");

    function show(release) {
      var next = release.getAttribute("data-v") === "next";
      rail.classList.toggle("is-next", next);
      if (date) date.textContent = release.getAttribute("data-date") || "";
      if (next) return;
      each(release.getAttribute("data-v").split("."), function (value, i) {
        if (digits[i]) digits[i].style.setProperty("--v", value);
      });
    }

    var observer = new IntersectionObserver(function (entries) {
      each(entries, function (entry) { if (entry.isIntersecting) show(entry.target); });
    }, { rootMargin: "-30% 0px -69% 0px", threshold: 0 });
    each(releases, function (el) { observer.observe(el); });
    show(releases[0]);
    root.classList.add("rail-ready");
  }

  // Screen recordings play only while their phone is on screen, and in the pinned story only the
  // active step's, restarting from its first frame each time that step comes back. They stay stills
  // under Reduce Motion or Save-Data until the visitor presses Play; Pause stops every recording on
  // the page. Until a recording is actually playing, the still underneath is what shows.
  function initClips() {
    var clips = document.querySelectorAll("video.clip");
    if (!clips.length || !hasIO) return;
    var conn = navigator.connection;
    var paused = !motionOK || !!(conn && conn.saveData);
    var toggles = [];

    function wanted(video) {
      if (paused || !video._waVisible) return false;
      var screen = video.closest(".story-screen");
      return !screen || screen.classList.contains("is-active");
    }

    function sync() {
      each(clips, function (video) {
        if (wanted(video)) {
          if (video.paused) {
            var started = video.play();
            if (started && started.catch) started.catch(function () {});
          }
        } else if (!video.paused) {
          video.pause();
        }
      });
    }

    function label() {
      each(toggles, function (button) {
        button.setAttribute("data-state", paused ? "paused" : "playing");
        button.setAttribute("aria-label", paused ? "Play the app recordings" : "Pause the app recordings");
      });
    }

    function setPaused(value) {
      paused = value;
      label();
      sync();
    }

    each(clips, function (video) {
      video.muted = true;
      video.addEventListener("playing", function () { video.classList.add("is-ready"); });
      video.addEventListener("error", function () { video.classList.remove("is-ready"); });
    });

    var phones = [];
    each(clips, function (video) {
      var phone = video.closest(".iphone");
      if (phone && phones.indexOf(phone) === -1) phones.push(phone);
    });
    each(phones, function (phone) {
      var button = document.createElement("button");
      button.type = "button";
      button.className = "clip-toggle";
      button.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true">' +
        '<path class="clip-icon-pause" d="M4 2.5h2.75v11H4zM9.25 2.5H12v11H9.25z"/>' +
        '<path class="clip-icon-play" d="M4.5 2.25 13.5 8l-9 5.75z"/></svg>';
      button.addEventListener("click", function () { setPaused(!paused); });
      phone.appendChild(button);
      toggles.push(button);
    });

    var observer = new IntersectionObserver(function (entries) {
      each(entries, function (entry) {
        entry.target._waVisible = entry.isIntersecting && entry.intersectionRatio >= 0.25;
      });
      sync();
    }, { threshold: [0, 0.25, 0.5] });
    each(clips, function (video) { observer.observe(video); });

    var story = document.querySelector(".story");
    var current = story ? story.getAttribute("data-active") : null;
    onStoryStep = function () {
      var step = story.getAttribute("data-active");
      if (step === current) return;
      current = step;
      var video = story.querySelector(".story-screen.is-active video.clip");
      if (video && video.readyState > 0) video.currentTime = 0;
      sync();
    };

    if (reduce) {
      var onChange = function () { if (reduce.matches) setPaused(true); };
      if (reduce.addEventListener) reduce.addEventListener("change", onChange);
      else if (reduce.addListener) reduce.addListener(onChange);
    }
    label();
  }

  function stopSay() {
    var section = document.querySelector(".say");
    if (!section) return;
    linked = [];
    section.classList.remove("say-ready");
    each(section.querySelectorAll("[style]"), function (el) { el.removeAttribute("style"); });
    each(section.querySelectorAll(".is-heard"), function (el) { el.classList.remove("is-heard"); });
  }

  // If the visitor turns on Reduce Motion while the page is open, stop moving things.
  function watchPreference() {
    if (!reduce) return;
    var stop = function () {
      if (!reduce.matches) return;
      root.classList.remove("motion-ready", "reveal-ready");
      stopSay();
    };
    if (reduce.addEventListener) reduce.addEventListener("change", stop);
    else if (reduce.addListener) reduce.addListener(stop);
  }

  function init() {
    try {
      initStory();
      initReleases();
      initDay();
      initReveal();
      initScrollLinked();
      initClips();
      watchPreference();
    } catch (err) {
      root.classList.remove("motion-ready", "reveal-ready");
      stopSay();
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
