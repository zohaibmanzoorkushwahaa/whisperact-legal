// The hero's example: one memo from the first word to the plan, inside one phone that never moves.
// The three screens are real captures of the same memo. This file hides parts of a capture under covers in its
// own flat background and lays the same parts back as separate pieces, so words can appear as they are said, a
// button can be pressed and a row can arrive. Then it walks .film[data-beat] along the timeline below.
//
// It is an enhancement: without it, or with Reduce Motion, the phone rests on Review memo (site.css), and with
// Reduce Motion the chapter buttons still switch screens, without moving anything.
//
// Contract (CSS owns every visual): .film[data-beat], .film.is-built, .film-word.is-said, .film-row/.film-check/
// .film-new (--n), .film-press--stop|add|mic, .film-controls[hidden] > button[data-chapter][aria-pressed] (--prog),
// .film-pause[data-state].
(function () {
  "use strict";

  var film = document.querySelector(".film");
  var controls = document.querySelector(".film-controls");
  if (!film || !controls || !window.requestAnimationFrame) return;

  var talk = film.querySelector(".film-sheet--talk .film-full");
  var review = film.querySelector(".film-sheet--review .film-full");
  var chapters = controls.querySelectorAll("[data-chapter]");
  var pauseButton = controls.querySelector(".film-pause");
  var reduce = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;

  // Timeline, in ms.
  var BEATS = [[0, "talk"], [5900, "stop"], [6120, "review"], [9150, "add"], [9380, "plan"], [13000, "mic"]];
  var CYCLE = 13240;
  var CHAPTERS = { talk: [0, 6120], review: [6120, 9380], plan: [9380, CYCLE] };

  // Each word of the transcript: x, y, width, height in capture pixels, and when it is said.
  var WORDS = [
    [88, 1032, 95, 34, 750], [186, 1032, 43, 34, 930], [230, 1032, 31, 34, 1050],
    [262, 1032, 46, 34, 1200], [312, 1032, 66, 34, 1420], [378, 1032, 124, 34, 1700], [503, 1032, 30, 34, 2080], [534, 1032, 66, 34, 2220],
    [603, 1032, 92, 34, 2800], [87, 1067, 160, 38, 3080], [248, 1067, 120, 38, 3480], [369, 1067, 30, 38, 3780], [400, 1067, 67, 38, 3920],
    [469, 1067, 65, 38, 4500], [538, 1067, 50, 38, 4760], [590, 1067, 86, 38, 4940], [87, 1106, 81, 36, 5240]
  ];

  function each(list, fn) { for (var i = 0; i < list.length; i++) fn(list[i], i); }
  function u(n) { return "calc(" + n + " * var(--u))"; }
  // Kept, not read from the media query each time: in Chrome a read that comes before the "change" event uses the
  // change up, and the event never arrives.
  var quiet = !!(reduce && reduce.matches);
  function still() { return quiet; }

  function box(className, x, y, w, h) {
    var el = document.createElement("div");
    el.className = className;
    el.style.left = u(x); el.style.top = u(y); el.style.width = u(w); el.style.height = u(h);
    return el;
  }

  // A part of a capture as its own element; ox, oy place it inside a parent that is itself a piece.
  function piece(className, name, x, y, w, h, n, ox, oy) {
    var el = box("film-piece " + className, x - (ox || 0), y - (oy || 0), w, h);
    var copy = film.querySelector('[data-film="' + name + '"]').cloneNode(true);
    copy.className = "";
    copy.removeAttribute("data-film");
    var img = copy.querySelector("img");
    img.removeAttribute("fetchpriority");
    each([copy, img], function (part) { part.style.width = u(800); part.style.height = u(1661); });
    copy.style.left = u(-x); copy.style.top = u(-y);
    img.style.left = "0"; img.style.top = "0";
    el.appendChild(copy);
    if (n != null) el.style.setProperty("--n", n);
    return el;
  }

  function cover(x, y, w, h, colour) {
    var el = box("film-cover", x, y, w, h);
    if (colour) el.style.setProperty("--cover", colour);
    return el;
  }

  var words = [], wave, time, waveContext, built = false;

  function build() {
    if (built) return;
    built = true;

    // Recording: the ribbon, the clock, the words and Stop.
    wave = document.createElement("canvas");
    wave.className = "film-wave";
    wave.style.left = u(34); wave.style.top = u(527); wave.style.width = u(732); wave.style.height = u(318);
    talk.appendChild(wave);
    waveContext = wave.getContext("2d");
    talk.appendChild(cover(420, 172, 68, 34, "#ebd9d3"));
    time = box("film-time", 420, 177, 68, 26);
    talk.appendChild(time);
    each(WORDS, function (w) {
      var el = cover(w[0], w[1], w[2], w[3]);
      el.className += " film-word";
      talk.appendChild(el);
      words.push(el);
    });
    talk.appendChild(cover(372, 1310, 216, 230));
    talk.appendChild(piece("film-press film-press--stop", "talk", 372, 1310, 216, 230));

    // Review memo: three rows with their ticks, and Add 3 items.
    review.appendChild(cover(40, 550, 720, 530));
    each([[554, 160, 650], [731, 160, 827], [908, 162, 1004]], function (r, n) {
      var row = piece("film-row", "review", 48, r[0], 704, r[1], n);
      row.appendChild(box("film-cover", 695 - 24 - 48, r[2] - 24 - r[0], 48, 48));
      row.lastChild.style.setProperty("--cover", "#ffffff");
      row.appendChild(piece("film-check", "review", 695 - 24, r[2] - 24, 48, 48, n, 48, r[0]));
      review.appendChild(row);
    });
    review.appendChild(cover(404, 1480, 344, 86, "#ffffff"));
    review.appendChild(piece("film-press film-press--add", "review", 409, 1484, 334, 77));

    // Plan: what the memo added, and the mic that starts the next one.
    var screen = film.querySelector(".film-screen");
    [[42, 342, 716, 166], [50, 916, 700, 80], [50, 1276, 640, 72]].forEach(function (r, n) {
      film.insertBefore(cover(r[0], r[1], r[2], r[3]), screen);
      film.insertBefore(piece("film-new", "plan", r[0], r[1], r[2], r[3], n), screen);
    });
    film.insertBefore(cover(592, 1350, 156, 146), screen);
    film.insertBefore(piece("film-press film-press--mic", "plan", 592, 1350, 156, 146), screen);

    film.classList.add("is-built");
  }

  // ── The recording ribbon ────────────────────────────────────────────────
  // One sine wave, drawn many times with its phase and height shifted a little each time, so the lines gather
  // along two edges, like the app's. It swells while words are being said. At its widest it reaches 134 above and
  // below its middle, so the canvas (320 tall, middle at 160) always holds all of it.
  var LINES = 46, STEP = 10, level = 0.6, phase = 0;

  function drawWave(dt) {
    if (!waveContext) return;
    var width = wave.clientWidth, height = wave.clientHeight;
    if (!width) return;
    var ratio = Math.min(window.devicePixelRatio || 1, 2);
    if (wave.width !== Math.round(width * ratio)) {
      wave.width = Math.round(width * ratio);
      wave.height = Math.round(height * ratio);
    }
    var speaking = false;
    for (var i = 0; i < WORDS.length; i++) {
      var since = elapsed - WORDS[i][4];
      if (since > -80 && since < 330) speaking = true;
    }
    level += ((speaking ? 1 : 0.5) - level) * Math.min(1, dt / 220);
    phase += dt * 0.0011;

    var c = waveContext, k = width / 742, scale = ratio * k;
    c.setTransform(scale, 0, 0, scale, 0, 0);
    c.fillStyle = "#efeee9";
    c.fillRect(0, 0, 742, 324);
    var fade = c.createLinearGradient(0, 0, 742, 0);
    fade.addColorStop(0, "rgba(209,84,40,0)");
    fade.addColorStop(0.03, "rgba(209,84,40,0)");
    fade.addColorStop(0.2, "rgba(209,84,40,0.4)");
    fade.addColorStop(0.5, "rgba(204,74,32,0.62)");
    fade.addColorStop(0.8, "rgba(209,84,40,0.4)");
    fade.addColorStop(0.97, "rgba(209,84,40,0)");
    fade.addColorStop(1, "rgba(209,84,40,0)");
    c.strokeStyle = fade;
    c.lineWidth = Math.max(1.1, 0.7 / k);
    for (var n = 0; n < LINES; n++) {
      var s = n / (LINES - 1);
      c.beginPath();
      for (var x = 0; x <= 742; x += STEP) {
        var t = x / 742;
        var y = 160 + (s - 0.5) * 128 * (0.72 + 0.28 * level)
          + Math.sin(t * 5.1 + s * 2.7 - 2.5 + phase) * 54 * level
          + Math.sin(t * 2.3 - s * 1.2 - phase * 0.7) * 16 * level;
        if (x) c.lineTo(x, y); else c.moveTo(x, y);
      }
      c.stroke();
    }
  }

  // ── The timeline ────────────────────────────────────────────────────────
  var elapsed = 0, last = null, paused = false, onScreen = true, running = false, beat = "", clock = "", chapter = "";

  function set(value) {
    if (value === beat) return;
    beat = value;
    film.setAttribute("data-beat", value);
  }

  function apply() {
    var now = BEATS[0][1];
    each(BEATS, function (b) { if (elapsed >= b[0]) now = b[1]; });
    set(now);
    each(words, function (el, i) { el.classList.toggle("is-said", now !== "mic" && elapsed >= WORDS[i][4]); });
    var seconds = "0:0" + Math.max(0, Math.min(9, Math.floor(elapsed / 640)));
    if (now === "mic") seconds = "0:00";
    if (seconds !== clock) { clock = seconds; time.textContent = seconds; }
    each(chapters, function (button) {
      var name = button.getAttribute("data-chapter"), span = CHAPTERS[name];
      var on = elapsed >= span[0] && elapsed < span[1];
      button.style.setProperty("--prog", on ? ((elapsed - span[0]) / (span[1] - span[0])).toFixed(3) : "0");
      if (on && name !== chapter) { chapter = name; press(name); }
    });
  }

  function press(name) {
    each(chapters, function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-chapter") === name ? "true" : "false"); });
  }

  // The loop stops when nothing should move (paused, off screen, a hidden tab, Reduce Motion) and play() starts it
  // again where it left off.
  function playing() { return !still() && !paused && onScreen && !document.hidden; }

  function frame(now) {
    if (!playing()) { running = false; return; }
    var dt = last === null ? 0 : Math.min(now - last, 100);
    last = now;
    elapsed = (elapsed + dt) % CYCLE;
    apply();
    if (beat === "talk" || beat === "stop") drawWave(dt);
    window.requestAnimationFrame(frame);
  }

  function play() {
    if (running || !playing()) return;
    running = true;
    last = null;
    window.requestAnimationFrame(frame);
  }

  function label() {
    pauseButton.setAttribute("data-state", paused ? "paused" : "playing");
    pauseButton.setAttribute("aria-label", paused ? "Play the example" : "Pause the example");
  }

  function rest(name) {
    film.classList.toggle("is-still", true);
    set(name);
    press(name);
  }

  each(chapters, function (button) {
    button.addEventListener("click", function () {
      var name = button.getAttribute("data-chapter");
      if (still()) { rest(name); return; }
      elapsed = CHAPTERS[name][0];
      paused = false;
      label();
      apply();
      play();
    });
  });
  pauseButton.addEventListener("click", function () { paused = !paused; label(); play(); });

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      onScreen = entries[entries.length - 1].isIntersecting;
      play();
    }, { threshold: 0.1 }).observe(film);
  }

  function start() {
    pauseButton.hidden = quiet;
    if (quiet) { rest("review"); return; }
    build();
    film.classList.remove("is-still");
    chapter = "";
    apply();
    drawWave(16);
    play();
  }

  label();
  start();
  controls.hidden = false;
  if (reduce && reduce.addEventListener) reduce.addEventListener("change", function (event) { quiet = event.matches; start(); });
  document.addEventListener("visibilitychange", play);
})();
