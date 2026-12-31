/* Focus picker on the training plans page. Without this script every plan shows, one after another. */
(function () {
  "use strict";
  var list = document.querySelector(".tr-tabs");
  if (!list) return;
  document.documentElement.classList.add("js");
  var tabs = Array.prototype.slice.call(list.querySelectorAll("[role=tab]"));
  var wide = window.matchMedia("(min-width: 900px)");

  function pick(tab, focus) {
    tabs.forEach(function (t) {
      var on = t === tab;
      t.setAttribute("aria-selected", String(on));
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute("aria-controls")).hidden = !on;
    });
    if (focus) tab.focus();
  }
  function fromHash() {
    var t = tabs.filter(function (x) { return "#" + x.getAttribute("aria-controls") === location.hash; })[0];
    if (t) pick(t);
    return t;
  }
  function orient() { list.setAttribute("aria-orientation", wide.matches ? "vertical" : "horizontal"); }

  tabs.forEach(function (t, i) {
    t.addEventListener("click", function () { pick(t); });
    t.addEventListener("keydown", function (e) {
      var n = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (n === undefined) return;
      e.preventDefault();
      pick(tabs[(n + tabs.length) % tabs.length], true);
    });
  });
  // Links in the example review open the matching plan.
  document.querySelectorAll("[data-plan]").forEach(function (a) {
    a.addEventListener("click", function (e) {
      var t = document.getElementById("tab-" + a.getAttribute("data-plan"));
      if (!t) return;
      e.preventDefault();
      pick(t);
      t.focus({ preventScroll: true });
      document.getElementById("plans").scrollIntoView();
    });
  });
  wide.addEventListener("change", orient);
  orient();
  pick(tabs[0]);
  if (fromHash()) document.getElementById("plans").scrollIntoView();
  window.addEventListener("hashchange", fromHash);
})();
