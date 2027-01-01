/* Coach directory (men's and women's pages): loads the file named in data-src on #dir-grid and filters it in the page. Counts of filters and clicks go to our own visit count (track.js). What you type is never sent. */
(function () {
  "use strict";
  var grid = document.getElementById("dir-grid");
  var countEl = document.getElementById("dir-count");
  var emptyEl = document.getElementById("dir-empty");
  var qEl = document.getElementById("dir-q");
  var chips = Array.prototype.slice.call(document.querySelectorAll(".dir-chip"));
  var programs = [];
  var level = "";
  var searchTimer = null;
  function track(ev, detail) { if (window.ssTrack) window.ssTrack(ev, detail); }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function copyText(text, btn) {
    function done() {
      var old = btn.textContent;
      btn.textContent = "Copied";
      btn.classList.add("is-done");
      setTimeout(function () { btn.textContent = old; btn.classList.remove("is-done"); }, 1600);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallback(); });
    } else { fallback(); }
    function fallback() {
      var t = document.createElement("textarea");
      t.value = text; t.setAttribute("readonly", ""); t.style.position = "fixed"; t.style.opacity = "0";
      document.body.appendChild(t); t.select();
      try { document.execCommand("copy"); done(); } catch (e) {}
      document.body.removeChild(t);
    }
  }

  function person(role, p, school) {
    var box = el("div", "dir-person");
    box.appendChild(el("span", "dir-role", role));
    box.appendChild(el("span", "dir-name", p.name || "Name not listed"));
    if (p.email) {
      var row = el("div", "dir-email-row");
      var a = el("a", "dir-email", p.email);
      a.href = "mailto:" + p.email;
      row.appendChild(a);
      var b = el("button", "dir-copy", "Copy");
      b.type = "button";
      b.setAttribute("aria-label", "Copy " + role.toLowerCase() + " email for " + (p.name || "this coach"));
      b.addEventListener("click", function () { copyText(p.email, b); track("dir_copy", school); });
      a.addEventListener("click", function () { track("dir_email", school); });
      row.appendChild(b);
      box.appendChild(row);
      if (p.shared) box.appendChild(el("span", "dir-tag", "Shared team inbox"));
      if (p.check) box.appendChild(el("span", "dir-tag dir-tag-warn", "Not confirmed, check the staff page"));
    } else {
      box.appendChild(el("span", "dir-noemail", "No email listed"));
    }
    return box;
  }

  function card(p) {
    var c = el("article", "dir-card");
    var top = el("div", "dir-card-top");
    top.appendChild(el("h2", "dir-school", p.school));
    top.appendChild(el("span", "dir-level", p.level));
    c.appendChild(top);
    if (p.head) c.appendChild(person("Head coach", p.head, p.school));
    if (p.asst) c.appendChild(person("Assistant", p.asst, p.school));
    if (p.note) c.appendChild(el("p", "dir-note", p.note));
    var s = el("a", "dir-source", "School staff page");
    s.href = p.source; s.target = "_blank"; s.rel = "noopener";
    s.addEventListener("click", function () { track("dir_staff", p.school); });
    c.appendChild(s);
    return c;
  }

  // "Hawai\u02bbi" and "Hawaii", "Saint Mary's" and "Saint Marys" all match
  function plain(s) {
    s = s.toLowerCase();
    if (s.normalize) s = s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    return s.replace(/['\u2018\u2019\u02bb]/g, "").replace(/[\u2013\u2014]/g, "-");
  }

  function haystack(p) {
    return plain([p.school, p.head && p.head.name, p.asst && p.asst.name, p.head && p.head.email, p.asst && p.asst.email]
      .filter(Boolean).join(" "));
  }

  function render() {
    var q = qEl.value.trim().toLowerCase();
    var terms = q ? plain(q).split(/\s+/) : [];
    var list = programs.filter(function (p) {
      if (level && p.level !== level) return false;
      for (var i = 0; i < terms.length; i++) if (p._h.indexOf(terms[i]) === -1) return false;
      return true;
    });
    grid.textContent = "";
    var frag = document.createDocumentFragment();
    list.forEach(function (p) { frag.appendChild(card(p)); });
    grid.appendChild(frag);
    emptyEl.hidden = list.length > 0;
    countEl.textContent = list.length === programs.length
      ? "Showing all " + programs.length + " programs"
      : "Showing " + list.length + " of " + programs.length + " programs";
    var params = [];
    if (level) params.push("level=" + encodeURIComponent(level));
    if (q) params.push("q=" + encodeURIComponent(q));
    try { history.replaceState(null, "", params.length ? "?" + params.join("&") : location.pathname); } catch (e) {}
  }

  chips.forEach(function (chip) {
    chip.addEventListener("click", function () {
      level = chip.getAttribute("data-level");
      chips.forEach(function (c) { c.setAttribute("aria-pressed", String(c === chip)); });
      render();
      track("dir_filter", level || "All");
    });
  });
  var renderTimer = null;
  qEl.addEventListener("input", function () {
    clearTimeout(renderTimer);
    renderTimer = setTimeout(render, 120);
    clearTimeout(searchTimer);
    // Count that a search happened and how many programs matched. The words typed are not sent.
    searchTimer = setTimeout(function () { if (qEl.value.trim()) track("dir_search", grid.children.length + " results"); }, 1500);
  });

  function setLevel(v) {
    chips.forEach(function (c) {
      var on = c.getAttribute("data-level") === v;
      if (on) level = v;
      c.setAttribute("aria-pressed", String(on));
    });
  }

  fetch(grid.getAttribute("data-src"))
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (data) {
      programs = data.programs;
      programs.forEach(function (p) { p._h = haystack(p); });
      var tot = document.getElementById("dir-total");
      if (tot) tot.textContent = String(programs.length);
      var m = /[?&]level=([^&]+)/.exec(location.search), s = /[?&]q=([^&]*)/.exec(location.search);
      if (m) setLevel(decodeURIComponent(m[1]));
      if (s) qEl.value = decodeURIComponent(s[1].replace(/\+/g, " "));
      render();
    })
    .catch(function () {
      countEl.textContent = "The directory could not load. Refresh the page to try again.";
    });
})();
