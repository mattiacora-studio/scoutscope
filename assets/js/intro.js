/*
  Binocular intro. Plays once per browser session on the homepage:
  the original Scoutscope logo appears, then the view pushes through the right lens into the page.
  Skippable (button, Esc, Enter, click). Skipped for reduced motion and after it has played once.
*/
(function () {
  "use strict";
  var KEY = "scoutscope_intro_seen";
  try {
    if (sessionStorage.getItem(KEY)) return;
  } catch (e) {}
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (!document.body || !document.body.animate) return;

  var overlay = document.createElement("div");
  overlay.className = "intro";
  overlay.setAttribute("role", "presentation");
  overlay.innerHTML =
    '<div class="intro-cam"><img class="intro-logo" src="assets/img/logo.png" alt="" width="424" height="342"></div>' +
    '<button type="button" class="intro-skip">Skip</button>';
  document.body.appendChild(overlay);
  document.documentElement.classList.add("intro-on");

  var cam = overlay.querySelector(".intro-cam");
  var logo = overlay.querySelector(".intro-logo");
  var done = false;
  var anims = [];

  function finish() {
    if (done) return;
    done = true;
    try { sessionStorage.setItem(KEY, "1"); } catch (e) {}
    anims.forEach(function (a) { try { a.cancel(); } catch (e) {} });
    var fade = overlay.animate([{ opacity: overlay.style.opacity || 1 }, { opacity: 0 }], { duration: 200, easing: "ease-out", fill: "forwards" });
    function remove() {
      document.documentElement.classList.remove("intro-on");
      if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("wheel", finish);
      window.removeEventListener("touchstart", finish);
    }
    fade.onfinish = remove;
    setTimeout(remove, 400);
  }
  function onKey(e) {
    if (/^(Escape|Enter| |ArrowDown|ArrowUp|PageDown|PageUp|End|Home|Tab)$/.test(e.key)) finish();
  }
  document.addEventListener("keydown", onKey);
  overlay.addEventListener("click", finish);
  // Any attempt to scroll skips the intro, so it never holds the page back.
  window.addEventListener("wheel", finish, { passive: true });
  window.addEventListener("touchstart", finish, { passive: true });

  // Right lens centre inside the logo image: about 71% across, 41% down.
  logo.style.transformOrigin = "71.5% 41%";
  anims.push(logo.animate(
    [{ opacity: 0, transform: "scale(0.92)" }, { opacity: 1, transform: "scale(1)" }],
    { duration: 600, easing: "cubic-bezier(.2,.8,.2,1)", fill: "both" }
  ));
  var zoom = logo.animate(
    [
      { transform: "scale(1)", offset: 0 },
      { transform: "scale(1)", offset: 0.55 },
      { transform: "scale(16)", offset: 1 }
    ],
    { duration: 2000, easing: "cubic-bezier(.6,.05,.9,.45)", fill: "both", composite: "replace" }
  );
  anims.push(zoom);
  // Fade the black away over the last stretch so the page appears through the lens.
  anims.push(overlay.animate(
    [{ opacity: 1, offset: 0 }, { opacity: 1, offset: 0.78 }, { opacity: 0, offset: 1 }],
    { duration: 2000, easing: "linear", fill: "both" }
  ));
  zoom.onfinish = finish;
})();
