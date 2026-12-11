/*
  Binocular intro. Plays once per browser session on the homepage:
  the original Scoutscope logo fades in and holds, then the right lens opens
  like a window and grows until the page fills the screen.
  The black is a ring (box-shadow) around a transparent circle, so only
  transform and opacity are animated. About 1.75s in all.
  Skippable (button, Esc, Enter, click, scroll). Skipped for reduced motion and after it has played once.
*/
(function () {
  "use strict";
  var KEY = "scoutscope_intro_seen";
  try {
    if (sessionStorage.getItem(KEY)) return;
  } catch (e) {}
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (!document.body || !document.body.animate) return;

  var FADE_IN = 250;
  var HOLD = 650;
  var REVEAL = 900;

  var overlay = document.createElement("div");
  overlay.className = "intro";
  overlay.setAttribute("role", "presentation");
  overlay.innerHTML =
    '<div class="intro-black"></div>' +
    '<div class="intro-lens"></div>' +
    '<div class="intro-cam"><img class="intro-logo" src="assets/img/logo.png" alt="" width="424" height="342"></div>' +
    '<button type="button" class="intro-skip">Skip</button>';
  document.body.appendChild(overlay);
  document.documentElement.classList.add("intro-on");

  // Hold the hero reel on its first frame until the lens opens, so the reveal lands on the cover.
  var reel = document.querySelector(".hero-reel");
  function releaseReel() {
    if (!reel || !reel.hasAttribute("data-hold")) return;
    reel.removeAttribute("data-hold");
    var pr = reel.play();
    if (pr && pr.catch) pr.catch(function () {});
  }
  if (reel) {
    reel.setAttribute("data-hold", "");
    reel.pause();
    try { reel.currentTime = 0; } catch (e) {}
  }

  var black = overlay.querySelector(".intro-black");
  var lens = overlay.querySelector(".intro-lens");
  var cam = overlay.querySelector(".intro-cam");
  var done = false;
  var anims = [];
  var timer = 0;

  function remove() {
    document.documentElement.classList.remove("intro-on");
    releaseReel();
    if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
    document.removeEventListener("keydown", onKey);
    window.removeEventListener("wheel", skip);
    window.removeEventListener("touchstart", skip);
  }

  function finish(natural) {
    if (done) return;
    done = true;
    clearTimeout(timer);
    try { sessionStorage.setItem(KEY, "1"); } catch (e) {}
    if (natural) {
      // The lens has already opened past the screen edges: nothing is covering the page.
      remove();
      return;
    }
    // Skipped early: freeze where it is, then fade out from there.
    anims.forEach(function (a) {
      try { a.commitStyles(); } catch (e) {}
      try { a.cancel(); } catch (e) {}
    });
    var from = getComputedStyle(overlay).opacity;
    var fade = overlay.animate([{ opacity: from }, { opacity: 0 }], { duration: 320, easing: "cubic-bezier(.4,0,.2,1)", fill: "forwards" });
    fade.onfinish = remove;
    setTimeout(remove, 600);
  }
  function skip() { finish(false); }
  function onKey(e) {
    if (/^(Escape|Enter| |ArrowDown|ArrowUp|PageDown|PageUp|End|Home|Tab)$/.test(e.key)) skip();
  }
  document.addEventListener("keydown", onKey);
  overlay.addEventListener("click", skip);
  // Any attempt to scroll skips the intro, so it never holds the page back.
  window.addEventListener("wheel", skip, { passive: true });
  window.addEventListener("touchstart", skip, { passive: true });

  // Place the lens window over the right lens of the logo (gold ring centre: 80% across, 43.5% down).
  var r = cam.getBoundingClientRect();
  var d = Math.max(24, r.width * 0.24);
  var cx = r.left + r.width * 0.8;
  var cy = r.top + r.height * 0.435;
  lens.style.width = lens.style.height = d + "px";
  lens.style.left = cx - d / 2 + "px";
  lens.style.top = cy - d / 2 + "px";
  // Scale needed for the window to clear the farthest screen corner.
  var far = Math.max(
    Math.hypot(cx, cy),
    Math.hypot(window.innerWidth - cx, cy),
    Math.hypot(cx, window.innerHeight - cy),
    Math.hypot(window.innerWidth - cx, window.innerHeight - cy)
  );
  var end = (far * 2.1) / d;

  // 1. Logo arrives and holds so the name lands.
  anims.push(cam.animate(
    [{ opacity: 0, transform: "scale(0.96)" }, { opacity: 1, transform: "scale(1)" }],
    { duration: FADE_IN, easing: "cubic-bezier(.2,.7,.2,1)", fill: "both" }
  ));

  // 2. The lens opens: black ring takes over from the plain black, window grows past the edges.
  var start = FADE_IN + HOLD;
  anims.push(lens.animate(
    [
      { transform: "scale(0.001)", opacity: 0, offset: 0 },
      { transform: "scale(1)", opacity: 1, offset: 0.18, easing: "cubic-bezier(.65,0,.35,1)" },
      { transform: "scale(" + end + ")", opacity: 1, offset: 1 }
    ],
    { duration: REVEAL, delay: start, fill: "both" }
  ));
  anims.push(black.animate(
    [{ opacity: 1 }, { opacity: 0 }],
    { duration: 1, delay: start + REVEAL * 0.18, fill: "both" }
  ));
  // The logo leaves early in the reveal, drifting slightly toward the viewer.
  cam.style.transformOrigin = "80% 43.5%";
  anims.push(cam.animate(
    [{ opacity: 1, transform: "scale(1)" }, { opacity: 0, transform: "scale(1.12)" }],
    { duration: REVEAL * 0.55, delay: start + REVEAL * 0.12, easing: "cubic-bezier(.4,0,.6,1)", fill: "forwards" }
  ));

  setTimeout(releaseReel, start);
  timer = setTimeout(function () { finish(true); }, start + REVEAL + 30);
})();
