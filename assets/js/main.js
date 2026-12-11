/* Shared behavior: fills in settings, renders samples, flags setup problems. */
(function () {
  "use strict";

  var C = window.SCOUTSCOPE || {};

  function qsa(sel, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(sel));
  }

  function isPlaceholder(v) {
    return !v || /YOUR-/i.test(String(v));
  }

  // Exposed so the order and pay pages can share the same check.
  window.SCOUTSCOPE_STATE = {
    supabaseReady: !isPlaceholder(C.supabaseUrl) && !isPlaceholder(C.supabaseKey),
    stripeReady: !isPlaceholder(C.stripePaymentLink),
  };

  // Year in footer
  qsa("[data-year]").forEach(function (el) {
    el.textContent = String(new Date().getFullYear());
  });

  // Instagram links and handle
  qsa("[data-instagram]").forEach(function (el) {
    el.setAttribute("href", C.instagramUrl || "#");
  });
  qsa("[data-handle]").forEach(function (el) {
    el.textContent = "@" + (C.instagramHandle || "scoutscopefc");
  });

  // Optional contact email
  qsa("[data-email]").forEach(function (el) {
    if (C.contactEmail) {
      el.setAttribute("href", "mailto:" + C.contactEmail);
      el.textContent = C.contactEmail;
      el.hidden = false;
    } else {
      el.hidden = true;
    }
  });
  qsa("[data-email-wrap]").forEach(function (el) {
    el.hidden = !C.contactEmail;
  });

  // Max file size copy
  qsa("[data-max-file]").forEach(function (el) {
    el.textContent = String(C.maxFileGB || 10);
  });

  // ---------- Samples ----------

  var grid = document.getElementById("sample-grid");
  var empty = document.getElementById("samples-empty");

  function icon(name) {
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("aria-hidden", "true");
    var use = document.createElementNS("http://www.w3.org/2000/svg", "use");
    use.setAttributeNS("http://www.w3.org/1999/xlink", "href", "assets/img/icons.svg#" + name);
    use.setAttribute("href", "assets/img/icons.svg#" + name);
    svg.appendChild(use);
    return svg;
  }

  function safeId(type, id) {
    id = String(id || "");
    if (type === "youtube") return /^[A-Za-z0-9_-]{6,20}$/.test(id) ? id : "";
    if (type === "vimeo") return /^[0-9]{4,12}$/.test(id) ? id : "";
    if (type === "mp4") return /^assets\/samples\/[A-Za-z0-9._-]+\.(mp4|mov|m4v|webm)$/i.test(id) ? id : "";
    return "";
  }

  function mountPlayer(stage, sample, id) {
    var node;
    if (sample.type === "mp4") {
      node = document.createElement("video");
      node.controls = true;
      node.autoplay = true;
      node.playsInline = true;
      node.preload = "metadata";
      node.src = id;
      if (sample.poster) node.poster = sample.poster;
    } else {
      node = document.createElement("iframe");
      node.allow = "autoplay; fullscreen; picture-in-picture";
      node.allowFullscreen = true;
      node.title = sample.title || "Sample highlight video";
      node.src =
        sample.type === "youtube"
          ? "https://www.youtube-nocookie.com/embed/" + id + "?autoplay=1&rel=0&modestbranding=1"
          : "https://player.vimeo.com/video/" + id + "?autoplay=1";
    }
    stage.textContent = "";
    stage.appendChild(node);
    if (node.focus) node.focus({ preventScroll: true });
    if (sample.type === "mp4") {
      node.addEventListener("ended", function () {
        node.controls = false;
        var end = document.createElement("div");
        end.className = "reel-end";
        var h = document.createElement("h3");
        h.textContent = "Want one like this?";
        var p = document.createElement("p");
        p.textContent = "That was the opening of " + (sample.title || "this tape") + ".";
        var row = document.createElement("div");
        row.className = "row";
        var order = document.createElement("a");
        order.className = "btn";
        order.href = "start.html";
        order.textContent = "Order yours \u00b7 $99";
        var again = document.createElement("button");
        again.type = "button";
        again.className = "btn btn-ghost";
        again.textContent = "Watch again";
        again.addEventListener("click", function () {
          end.remove();
          node.controls = true;
          node.currentTime = 0;
          node.play();
        });
        row.appendChild(order);
        row.appendChild(again);
        end.appendChild(h);
        end.appendChild(p);
        end.appendChild(row);
        stage.appendChild(end);
      });
    }
  }

  function renderSamples() {
    if (!grid || !empty) return;
    var list = (C.samples || []).filter(function (s) {
      return s && safeId(s.type, s.id);
    });

    if (!list.length) {
      grid.hidden = true;
      empty.hidden = false;
      return;
    }

    empty.hidden = true;
    grid.hidden = false;
    grid.className = "reel";
    grid.textContent = "";

    var stage = document.createElement("div");
    stage.className = "reel-stage";
    var caption = document.createElement("div");
    caption.className = "reel-caption";
    var capName = document.createElement("h3");
    var capMeta = document.createElement("p");
    var capFull = document.createElement("a");
    capFull.className = "reel-full";
    capFull.target = "_blank";
    capFull.rel = "noopener";
    capFull.textContent = "Watch the full tape";
    caption.appendChild(capName);
    caption.appendChild(capMeta);
    caption.appendChild(capFull);

    var picker = document.createElement("div");
    picker.className = "reel-list";
    picker.setAttribute("role", "group");
    picker.setAttribute("aria-label", "Choose a player");

    var buttons = [];

    function show(i, play) {
      var s = list[i];
      var id = safeId(s.type, s.id);
      buttons.forEach(function (b, j) {
        b.setAttribute("aria-pressed", j === i ? "true" : "false");
      });
      capName.textContent = s.title || "Highlight video";
      capMeta.textContent = s.meta || "";
      capMeta.hidden = !s.meta;
      var fullLocal = /^tapes\.html#[a-z0-9-]+$/.test(s.full || "");
      var full = fullLocal || /^https:\/\/(www\.)?(youtube\.com|youtu\.be)\//.test(s.full || "") ? s.full : "";
      capFull.hidden = !full;
      if (full) {
        capFull.href = full;
        if (fullLocal) { capFull.removeAttribute("target"); capFull.removeAttribute("rel"); }
        else { capFull.target = "_blank"; capFull.rel = "noopener"; }
      }

      stage.textContent = "";
      if (play) {
        mountPlayer(stage, s, id);
        return;
      }
      if (s.poster && /^assets\/samples\/[A-Za-z0-9._-]+$/.test(s.poster)) {
        var img = document.createElement("img");
        img.className = "sample-poster";
        img.src = s.poster;
        img.alt = "";
        img.decoding = "async";
        stage.appendChild(img);
      }
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "sample-play";
      btn.setAttribute("aria-label", "Play " + (s.title || "sample video"));
      var circle = document.createElement("span");
      circle.appendChild(icon("play"));
      btn.appendChild(circle);
      btn.addEventListener("click", function () {
        mountPlayer(stage, s, id);
      });
      stage.appendChild(btn);
    }

    list.forEach(function (s, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "reel-pick";
      var n = document.createElement("strong");
      n.textContent = s.title || "Highlight video";
      b.appendChild(n);
      if (s.short) {
        var m = document.createElement("span");
        m.textContent = s.short;
        b.appendChild(m);
      }
      b.addEventListener("click", function () {
        show(i, true);
        if (window.matchMedia("(max-width: 899px)").matches) {
          stage.scrollIntoView({ block: "start", behavior: "smooth" });
        }
      });
      buttons.push(b);
      picker.appendChild(b);
    });

    var main = document.createElement("div");
    main.className = "reel-main";
    main.appendChild(stage);
    main.appendChild(caption);
    grid.appendChild(main);
    grid.appendChild(picker);
    show(0, false);
  }

  renderSamples();

  // Phone keyboard: after a field gets focus, make sure it sits above the keyboard.
  var vv = window.visualViewport;
  if (vv && window.matchMedia("(pointer: coarse)").matches) {
    document.addEventListener("focusin", function (e) {
      var el = e.target;
      if (!el || !/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.type === "checkbox" || el.type === "file") return;
      function keepVisible() {
        if (document.activeElement !== el) return;
        var r = el.getBoundingClientRect();
        var top = vv.offsetTop + 84; // below the sticky header
        var bottom = vv.offsetTop + vv.height - 24;
        var shift = 0;
        if (r.bottom > bottom) shift = r.bottom - bottom;
        if (r.top - shift < top) shift = r.top - top;
        if (shift) window.scrollBy(0, shift);
      }
      setTimeout(keepVisible, 300);
      vv.addEventListener("resize", function onResize() {
        if (document.activeElement !== el) {
          vv.removeEventListener("resize", onResize);
          return;
        }
        keepVisible();
      });
    });
  }
})();
