/* Shared behavior: fills in settings, renders samples, flags setup problems. */
(function () {
  "use strict";

  var C = window.SCOUTSCOPE || {};

  // Old links that end in .html still work. Show the clean address in the bar.
  if (/\.html$/.test(location.pathname) && window.history && history.replaceState) {
    var clean = location.pathname.replace(/\/index\.html$/, "/").replace(/\.html$/, "");
    history.replaceState(null, "", clean + location.search + location.hash);
  }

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


  // Time-limited offers: hide anything marked with data-promo-until once that moment has passed.
  qsa("[data-promo-until]").forEach(function (el) {
    var until = Date.parse(el.getAttribute("data-promo-until"));
    if (!isNaN(until) && Date.now() >= until) el.hidden = true;
  });
  // The other half: data-promo-from starts hidden in the page and shows from that moment on.
  qsa("[data-promo-from]").forEach(function (el) {
    var from = Date.parse(el.getAttribute("data-promo-from"));
    if (!isNaN(from) && Date.now() >= from) el.hidden = false;
  });

  // Header menu (phones and tablets)
  (function () {
    var btn = document.querySelector(".menu-btn");
    var panel = document.getElementById("site-menu");
    if (!btn || !panel) return;
    function setOpen(open) {
      btn.setAttribute("aria-expanded", String(open));
      btn.setAttribute("aria-label", open ? "Close menu" : "Menu");
      panel.hidden = !open;
    }
    btn.addEventListener("click", function () { setOpen(panel.hidden); });
    panel.addEventListener("click", function (e) { if (e.target.closest("a")) setOpen(false); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !panel.hidden) { setOpen(false); btn.focus(); } });
    document.addEventListener("click", function (e) { if (!panel.hidden && !e.target.closest(".site-header")) setOpen(false); });
    window.addEventListener("resize", function () { if (window.innerWidth >= 980) setOpen(false); });
  })();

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
    if (sample.type === "mp4" && node.play) {
      var started = node.play();
      if (started && started.catch) started.catch(function () {});
    }
    if (sample.type === "mp4") {
      node.addEventListener("ended", function () {
        node.controls = false;
        var end = document.createElement("div");
        end.className = "reel-end";
        var h = document.createElement("h3");
        h.textContent = "Want one like this?";
        var p = document.createElement("p");
        p.textContent = "That was the opening of " + (sample.title ? sample.title + "'s tape" : "this tape") + ".";
        var row = document.createElement("div");
        row.className = "row";
        var order = document.createElement("a");
        order.className = "btn";
        order.href = "start";
        order.textContent = "Order your tape \u00b7 $99";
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

  // The two big covers on the home page play in place.
  qsa("[data-star]").forEach(function (card) {
    var stage = card.querySelector(".star-media");
    var file = "assets/samples/" + card.getAttribute("data-star") + ".mp4";
    var s = (C.samples || []).filter(function (x) { return x && x.id === file; })[0];
    if (!stage || !s || !safeId(s.type, s.id)) return;
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "sample-play";
    btn.setAttribute("aria-label", "Play " + s.title);
    var circle = document.createElement("span");
    circle.appendChild(icon("play"));
    btn.appendChild(circle);
    btn.addEventListener("click", function () { mountPlayer(stage, s, s.id); });
    stage.appendChild(btn);
  });

  function renderSamples() {
    if (!grid || !empty) return;
    var list = (C.samples || []).filter(function (s) {
      return s && !s.star && safeId(s.type, s.id);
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
      // Always one meta line: position, plus club or note when there is one.
      capMeta.textContent = [s.short, s.meta].filter(Boolean).join(" \u00b7 ");
      capMeta.hidden = !capMeta.textContent;
      var fullLocal = /^tapes#[a-z0-9-]+$/.test(s.full || "");
      var full = fullLocal || /^https:\/\/(www\.)?(youtube\.com|youtu\.be)\//.test(s.full || "") ? s.full : "";
      capFull.style.visibility = full ? "" : "hidden";
      capFull.setAttribute("aria-hidden", full ? "false" : "true");
      capFull.tabIndex = full ? 0 : -1;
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

  // Someone who started an order and left sees "Finish order" when they come back.
  try {
    var draft = JSON.parse(window.localStorage.getItem("scoutscope_draft") || "null");
    if (draft && Date.now() - draft.at < 7 * 24 * 3600 * 1000) {
      qsa(".header-cta .btn[href='start'], .menu-order").forEach(function (b) { b.textContent = "Finish order"; });
    }
  } catch (e) {}

  // Hero reel: still poster for reduced motion, and paused while off screen.
  var reel = document.querySelector(".hero-reel");
  if (reel) {
    var still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (still) {
      reel.removeAttribute("autoplay");
      reel.pause();
    } else if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) {
            if (reel.hasAttribute("data-hold")) return; // the intro starts it when the lens opens
            var pr = reel.play();
            if (pr && pr.catch) pr.catch(function () {});
          } else {
            reel.pause();
          }
        });
      }).observe(reel);
    }
  }

  // Full tapes: a clean cover with one play button; browser controls appear after the first play.
  // Posters further down the tapes page load only when they come near the screen.
  var lazyPosters = qsa("video[data-poster]");
  if (lazyPosters.length) {
    var setPoster = function (v) { v.poster = v.getAttribute("data-poster"); v.removeAttribute("data-poster"); };
    if ("IntersectionObserver" in window) {
      var po = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) { setPoster(en.target); po.unobserve(en.target); }
        });
      }, { rootMargin: "600px 0px" });
      lazyPosters.forEach(function (v) { po.observe(v); });
    } else {
      lazyPosters.forEach(setPoster);
    }
  }

  qsa(".tape video").forEach(function (v) {
    // Only one tape plays at a time.
    v.addEventListener("play", function () {
      qsa(".tape video").forEach(function (o) {
        if (o !== v && !o.paused) o.pause();
      });
    });
    var wrap = document.createElement("div");
    wrap.className = "tape-media";
    v.parentNode.insertBefore(wrap, v);
    wrap.appendChild(v);
    v.controls = false;
    var b = document.createElement("button");
    b.type = "button";
    b.className = "sample-play";
    b.setAttribute("aria-label", "Play " + (v.getAttribute("aria-label") || "tape"));
    var circle = document.createElement("span");
    circle.appendChild(icon("play"));
    b.appendChild(circle);
    function start() {
      if (!b.isConnected) return;
      v.controls = true;
      b.remove();
      var pr = v.play();
      if (pr && pr.catch) pr.catch(function () {});
    }
    b.addEventListener("click", function () {
      start();
      v.focus({ preventScroll: true });
    });
    wrap.appendChild(b);

    // Back and forward 5 seconds, next to the player's name.
    var body = v.closest(".tape") && v.closest(".tape").querySelector(".tape-body");
    if (!body) return;
    var row = document.createElement("div");
    row.className = "tape-skip";
    row.setAttribute("role", "group");
    row.setAttribute("aria-label", "Skip");
    [[-5, "\u22125s", "Back 5 seconds"], [5, "+5s", "Forward 5 seconds"]].forEach(function (d) {
      var sb = document.createElement("button");
      sb.type = "button";
      sb.textContent = d[1];
      sb.setAttribute("aria-label", d[2]);
      sb.disabled = true; // until this tape has started
      sb.addEventListener("click", function () {
        var to = (v.currentTime || 0) + d[0];
        if (isFinite(v.duration)) to = Math.min(to, v.duration - 0.1);
        v.currentTime = Math.max(0, to);
      });
      row.appendChild(sb);
    });
    body.classList.add("has-skip");
    body.appendChild(row);
    v.addEventListener("play", function () {
      qsa("button", row).forEach(function (x) { x.disabled = false; });
      var e = wrap.querySelector(".tape-end");
      if (e) e.remove();
      v.controls = true;
    });

    // End of a tape: offer the next step instead of a frozen last frame.
    v.addEventListener("ended", function () {
      if (wrap.querySelector(".tape-end")) return;
      var end = document.createElement("div");
      end.className = "tape-end";
      v.controls = false;
      end.innerHTML = '<p>Want one like this?</p><div class="tape-end-row"><a class="btn" href="start">Order your tape &middot; $99</a><button type="button" class="btn btn-ghost">Watch again</button></div>';
      end.querySelector("button").addEventListener("click", function () {
        end.remove();
        v.currentTime = 0;
        var pr = v.play();
        if (pr && pr.catch) pr.catch(function () {});
      });
      wrap.appendChild(end);
    });
  });

  // Phone keyboard: track the visible height (--vv-h, .kb-open) and keep the focused field
  // centred in what is left of the screen, after focus and whenever the keyboard resizes.
  var vv = window.visualViewport;
  var root = document.documentElement;
  function visibleHeight() {
    var css = parseFloat(getComputedStyle(root).getPropertyValue("--vv-h"));
    var h = vv ? vv.height : window.innerHeight;
    return css > 0 ? Math.min(css, h) : h;
  }
  function typingField(el) {
    return el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) && el.type !== "checkbox" && el.type !== "file" && el.type !== "hidden";
  }
  function keepVisible() {
    var el = document.activeElement;
    if (!typingField(el)) return;
    var header = document.querySelector(".site-header");
    var top = (vv ? vv.offsetTop : 0) + (header ? header.offsetHeight : 0) + 12;
    var bottom = (vv ? vv.offsetTop : 0) + visibleHeight() - 16;
    var field = el.closest(".field") || el;
    var r = field.getBoundingClientRect();
    if (r.top >= top && r.bottom <= bottom) return;
    var target;
    if (r.height > bottom - top) target = r.top - top; // taller than the gap: show its top
    else target = r.top - (top + (bottom - top - r.height) / 2); // centre it
    window.scrollBy({ top: target, behavior: "auto" });
  }
  if (window.matchMedia("(pointer: coarse)").matches) {
    document.addEventListener("focusin", function (e) {
      if (!typingField(e.target)) return;
      setTimeout(keepVisible, 60);
      setTimeout(keepVisible, 350);
    });
    if (vv) {
      vv.addEventListener("resize", function () {
        var open = vv.height < window.innerHeight * 0.8;
        root.classList.toggle("kb-open", open);
        if (open) root.style.setProperty("--vv-h", Math.round(vv.height) + "px");
        else root.style.removeProperty("--vv-h");
        keepVisible();
      });
    }
  }
})();
