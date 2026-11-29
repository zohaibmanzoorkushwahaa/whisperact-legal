// Concept D hero: the looping example. One memo is spoken, its phrases are marked, the three items come out and fly
// into the device, whose screen turns from Review into the result; then the next device (iPhone → iPad → iPhone Duo).
// Everything here is an enhancement: without it (or with Reduce Motion) the stage stays at its markup state, the
// sorted items on iPhone, and with Reduce Motion the device buttons still switch devices, without moving anything.
//
// Contract (CSS owns every visual): .dh-stage[data-device][data-step], .dh-dev--<device>.is-done,
// .dh-controls[hidden] > .dh-tabs button[data-device][aria-pressed] with .dh-tab-fill (--prog), .dh-pause[data-state].
(function () {
  "use strict";

  var stage = document.querySelector(".dh-stage");
  var controls = document.querySelector(".dh-controls");
  if (!stage || !controls || !window.requestAnimationFrame) return;

  var DEVICES = ["iphone", "ipad", "duo"];
  var CYCLE = 7800;                       // ms each device plays
  var STEPS = [[0, "0"], [450, "1"], [2600, "2"], [4900, "3"], [7300, "4"]];
  var reduce = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
  var tabs = controls.querySelectorAll(".dh-tabs button");
  var pauseButton = controls.querySelector(".dh-pause");

  var index = 0;            // the device playing
  var elapsed = 0;          // ms into its cycle
  var last = null;          // the previous frame's timestamp
  var userPaused = false;   // Pause pressed
  var visible = true;       // on screen and the tab visible
  var step = stage.getAttribute("data-step");
  var leaving = null;       // the device fading out, and when to clear its result screen

  function device(name) { return stage.querySelector(".dh-dev--" + name); }

  function each(list, fn) { for (var i = 0; i < list.length; i++) fn(list[i], i); }

  function setStep(value) {
    if (value === step) return;
    step = value;
    stage.setAttribute("data-step", value);
    if (value === "3") device(DEVICES[index]).classList.add("is-done");
  }

  function show(i) {
    var previous = DEVICES[index];
    index = i;
    stage.setAttribute("data-device", DEVICES[i]);
    each(tabs, function (tab) {
      var on = tab.getAttribute("data-device") === DEVICES[i];
      tab.setAttribute("aria-pressed", on ? "true" : "false");
      tab.style.setProperty("--prog", "0");
    });
    if (previous !== DEVICES[i]) {
      if (leaving) device(leaving.name).classList.remove("is-done");
      leaving = { name: previous, at: 900 };   // clear its result once it has faded out
    }
    device(DEVICES[i]).classList.remove("is-done");
  }

  function playing() { return !userPaused && visible && !(reduce && reduce.matches); }

  function frame(now) {
    if (last === null) last = now;
    var dt = Math.min(now - last, 100);
    last = now;
    if (playing()) {
      elapsed += dt;
      if (leaving) {
        leaving.at -= dt;
        if (leaving.at <= 0) { device(leaving.name).classList.remove("is-done"); leaving = null; }
      }
      if (elapsed >= CYCLE) {
        elapsed = 0;
        show((index + 1) % DEVICES.length);
        stage.setAttribute("data-step", "0");
        step = "0";
      }
      var target = "0";
      for (var s = 0; s < STEPS.length; s++) if (elapsed >= STEPS[s][0]) target = STEPS[s][1];
      setStep(target);
      var tab = tabs[index];
      if (tab) tab.style.setProperty("--prog", (elapsed / CYCLE).toFixed(3));
    }
    window.requestAnimationFrame(frame);
  }

  function labelPause() {
    if (!pauseButton) return;
    pauseButton.setAttribute("data-state", userPaused ? "paused" : "playing");
    pauseButton.setAttribute("aria-label", userPaused ? "Play the example" : "Pause the example");
  }

  // A device button restarts the example on that device (with Reduce Motion it just shows its sorted state).
  each(tabs, function (tab) {
    tab.addEventListener("click", function () {
      var i = DEVICES.indexOf(tab.getAttribute("data-device"));
      if (i < 0) return;
      show(i);
      if (reduce && reduce.matches) { setStep("2"); return; }
      elapsed = 0;
      stage.setAttribute("data-step", "0");
      step = "0";
      if (userPaused) { userPaused = false; labelPause(); }
    });
  });
  if (pauseButton) {
    pauseButton.addEventListener("click", function () { userPaused = !userPaused; labelPause(); });
  }

  // Stop when the hero is off screen or the tab is hidden; nothing moves that nobody sees.
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting && !document.hidden;
    }, { threshold: 0.15 }).observe(stage);
  }
  document.addEventListener("visibilitychange", function () { if (document.hidden) visible = false; });

  controls.hidden = false;
  if (reduce && reduce.matches) {
    if (pauseButton) pauseButton.hidden = true;
  } else {
    stage.setAttribute("data-step", "0");
    step = "0";
  }
  if (reduce && reduce.addEventListener) {
    reduce.addEventListener("change", function () {
      if (reduce.matches) { setStep("2"); if (pauseButton) pauseButton.hidden = true; }
      else if (pauseButton) pauseButton.hidden = false;
    });
  }
  labelPause();
  window.requestAnimationFrame(frame);
})();
