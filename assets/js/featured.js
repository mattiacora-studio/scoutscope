/* Get featured page: check the form, upload the clip or photo to private storage in 50 MB parts,
   then send the details to the order Worker (it emails Mattia). Nothing leaves the browser before "Send". */
(function () {
  "use strict";
  var API = "https://scoutscope-order-alert.mattiacora.workers.dev";
  var PART = 50 * 1024 * 1024, MAX_BYTES = 1e9, MAX_SECONDS = 90;
  var form = document.getElementById("featured-form");
  if (!form) return;
  var $ = function (id) { return document.getElementById(id); };
  var val = function (id) { return $(id).value.trim(); };
  var picked = function (name) { var r = form.querySelector('input[name="' + name + '"]:checked'); return r ? r.value : ""; };
  var QUESTIONS = ["q_start", "q_memory", "q_player", "q_now", "q_five"];
  var fileProblem = {}; // clip / photo: why the chosen file can't be used
  var uploaded = null;  // { file, key }: kept so "try again" does not upload twice
  var open = null;      // unfinished upload, given back if the page closes
  var busy = false;

  function isClip() { return picked("kind") === "clip"; }

  function render() {
    var who = picked("who"), clip = isClip();
    $("ask").hidden = who !== "minor";
    $("rest").hidden = who !== "parent" && who !== "adult";
    $("part-clip").hidden = !clip;
    $("part-feature").hidden = clip;
    $("send").textContent = clip ? "Send my clip" : "Send my story";
    $("ok_post-text").textContent = permission();
  }
  // The exact words agreed to are sent along, so the alert email is a record of the permission.
  function permission() {
    return (picked("who") === "adult"
      ? "I am the player and I am 18 or older. "
      : "I am this player's parent or legal guardian, and the player is 13 or older. ")
      + "Scoutscope may post what I am sending, as described above, after I say yes to the finished post.";
  }

  function setError(id, msg) {
    $("err-" + id).textContent = msg || "";
    var f = form.querySelector('[data-field="' + id + '"]');
    if (f) f.classList.toggle("invalid", !!msg);
    if ($(id) && $(id).setAttribute) $(id).setAttribute("aria-invalid", msg ? "true" : "false");
  }

  function check() {
    var errors = [], clip = isClip(), handle = /^@?[A-Za-z0-9._]{1,30}$/;
    form.querySelectorAll(".error-msg").forEach(function (e) { setError(e.id.slice(4), ""); });
    function need(bad, id, msg) { if (bad) errors.push([id, msg]); }
    need(!val("show_name"), "show_name", "Enter the name to show.");
    need(!val("club"), "club", "Enter the club or team.");
    need(!val("position"), "position", "Enter a position.");
    need(!val("age_group"), "age_group", "Choose an age group.");
    need(val("tag") && !handle.test(val("tag")), "tag", "Enter just the handle, like @scoutscopefc.");
    need(val("club_tag") && !handle.test(val("club_tag")), "club_tag", "Enter just the handle, like @scoutscopefc.");
    if (clip) {
      need(!$("clip").files.length && !val("clip_link"), "clip", "Choose a video or paste a link below.");
      need($("clip").files.length && fileProblem.clip, "clip", fileProblem.clip);
      need(val("clip_link") && !/^https:\/\/\S+\.\S+/i.test(val("clip_link")), "clip_link", "Paste the full link, starting with https://");
    } else {
      need(QUESTIONS.filter(val).length < 3, "interview", "Answer at least three questions.");
      need(!$("photo").files.length, "photo", "Choose a photo.");
      need($("photo").files.length && fileProblem.photo, "photo", fileProblem.photo);
    }
    need(!val("your_name"), "your_name", "Enter your full name.");
    need(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(val("your_email")), "your_email", "Enter an email we can reach you at.");
    need(!$("ok_post").checked, "ok_post", "We need this to post anything.");
    need(!$("ok_rights").checked, "ok_rights", "Please confirm this too.");
    errors.forEach(function (e) { setError(e[0], e[1]); });
    if (errors.length) {
      var id = errors[0][0], box = $("err-" + id), target = $(id);
      if (target && !target.hidden && target.focus) target.focus({ preventScroll: true });
      box.scrollIntoView({ block: "center" });
    }
    return !errors.length;
  }

  function choose(input) {
    var id = input.id, f = input.files[0], out = $(id + "-name");
    fileProblem[id] = "";
    out.hidden = !f;
    out.textContent = f ? f.name : "";
    form.querySelector('[data-pick="' + id + '"]').textContent = (f ? "Change " : "Choose a ") + (id === "clip" ? "video" : "photo");
    if (!f) return;
    if (f.size > MAX_BYTES) {
      fileProblem[id] = "That file is too big. Trim it on your phone first" + (id === "clip" ? ", or paste a link below." : ".");
      setError(id, fileProblem[id]);
      return;
    }
    if (id !== "clip") return;
    // Read the length in the browser. If the browser can't open this video type, let it through.
    var v = document.createElement("video"), url = URL.createObjectURL(f);
    v.preload = "metadata";
    v.onloadedmetadata = function () {
      URL.revokeObjectURL(url);
      if (input.files[0] !== f || !(v.duration > MAX_SECONDS) || v.duration === Infinity) return;
      fileProblem.clip = "That video is " + Math.round(v.duration) + " seconds. Trim it to the best 60 seconds, or paste a link and tell us the time.";
      setError("clip", fileProblem.clip);
    };
    v.onerror = function () { URL.revokeObjectURL(url); };
    v.src = url;
  }

  function progress(text, pct) {
    $("progress").hidden = !text;
    $("progress-text").textContent = text || "";
    $("progress-bar").style.width = (pct || 0) + "%";
  }
  function post(path, body) {
    return fetch(API + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (d) {
          if (!r.ok) { var e = new Error(d.error || ""); e.friendly = !!d.friendly; throw e; }
          return d;
        });
      });
  }
  function ids(u) { return "?key=" + encodeURIComponent(u.key) + "&uploadId=" + encodeURIComponent(u.uploadId) + "&size=" + u.file.size; }
  function sendPart(u, n, tries) {
    var start = (n - 1) * PART, blob = u.file.slice(start, Math.min(start + PART, u.file.size));
    return new Promise(function (resolve, reject) {
      var x = new XMLHttpRequest();
      x.open("PUT", API + "/upload/part" + ids(u) + "&n=" + n);
      x.upload.onprogress = function (e) {
        var pct = Math.min(99, Math.floor((start + e.loaded) / u.file.size * 100));
        progress("Uploading " + pct + "%. Keep this page open.", pct);
      };
      x.onload = function () {
        var d = {}; try { d = JSON.parse(x.responseText); } catch (e) {}
        if (x.status === 200 && d.etag) resolve({ n: n, etag: d.etag }); else reject(new Error("part"));
      };
      x.onerror = function () { reject(new Error("network")); };
      x.send(blob);
    }).catch(function (err) {
      if (tries >= 3) throw err;
      return new Promise(function (r) { setTimeout(r, 2000 * (tries + 1)); }).then(function () { return sendPart(u, n, tries + 1); });
    });
  }
  function giveBack() {
    if (open) fetch(API + "/upload/abort" + ids(open), { method: "POST", keepalive: true }).catch(function () {});
    open = null;
  }
  function upload(file) {
    if (!file) return Promise.resolve(null);
    if (uploaded && uploaded.file === file) return Promise.resolve(uploaded.key);
    progress("Starting the upload.", 0);
    return post("/upload/start", { kind: "community", name: file.name, size: file.size, type: file.type, player: val("show_name") }).then(function (d) {
      var u = open = { file: file, key: d.key, uploadId: d.uploadId }, parts = [], total = Math.ceil(file.size / PART);
      function step(n) {
        if (n > total) return post("/upload/done" + ids(u), { parts: parts });
        return sendPart(u, n, 0).then(function (p) { parts.push(p); return step(n + 1); });
      }
      return step(1).then(function () { open = null; uploaded = { file: file, key: u.key }; return u.key; });
    });
  }

  function details(key) {
    var clip = isClip(), b = { kind: picked("kind"), who: picked("who"), file: key, permission: permission(), ok_post: $("ok_post").checked, ok_rights: $("ok_rights").checked };
    ["show_name", "club", "position", "age_group", "tag", "club_tag", "your_name", "your_email", "website"]
      .concat(clip ? ["clip_link", "clip_note"] : QUESTIONS).forEach(function (id) { b[id] = val(id); });
    return b;
  }
  function lock(on) {
    busy = on;
    $("send").disabled = on;
    form.querySelectorAll("fieldset, input, select, textarea, button[data-pick]").forEach(function (e) { e.disabled = on; });
  }

  form.addEventListener("change", function (e) {
    if (e.target.name === "kind" || e.target.name === "who") render();
  });
  // Clear a field's error as soon as it is changed.
  ["input", "change"].forEach(function (type) {
    form.addEventListener(type, function (e) {
      var f = e.target.closest("[data-field]"), id = f ? f.getAttribute("data-field") : /^q_/.test(e.target.id) ? "interview" : "";
      if (id && $("err-" + id)) setError(id, "");
      if (/^q_/.test(e.target.id)) setError("interview", "");
      if (type === "change" && e.target.type === "file") choose(e.target);
    });
  });
  form.querySelectorAll("[data-pick]").forEach(function (b) {
    b.addEventListener("click", function () { $(b.getAttribute("data-pick")).click(); });
  });
  $("ask-copy").addEventListener("click", function () {
    var b = this, text = $("ask-text").textContent;
    function copy() {
      navigator.clipboard.writeText(text).then(function () { b.textContent = "Copied. Now text it to them."; },
        function () { b.textContent = "Press and hold the message to copy it"; });
    }
    if (navigator.share) navigator.share({ text: text }).catch(function (e) { if (e.name !== "AbortError") copy(); });
    else copy();
  });

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (busy || $("rest").hidden || !check()) return;
    $("send-alert").hidden = true;
    var email = val("your_email"), file = $(isClip() ? "clip" : "photo").files[0], label = $("send").textContent;
    var body = details(null); // read the form before it is locked
    lock(true);
    $("send").textContent = "Sending";
    upload(file).then(function (key) {
      progress("Almost done.", 100);
      body.file = key;
      return post("/clip", body);
    }).then(function () {
      busy = false;
      $("done-email").textContent = email;
      form.hidden = true;
      $("done").hidden = false;
      $("done").focus();
      $("done").scrollIntoView({ block: "center" });
    }).catch(function (err) {
      giveBack();
      lock(false);
      progress("");
      $("send").textContent = label;
      $("send-alert").textContent = err && err.friendly ? err.message
        : "That didn\u2019t send. Your answers are still here. Check your connection and tap the button again.";
      $("send-alert").hidden = false;
    });
  });
  window.addEventListener("pagehide", giveBack);
  window.addEventListener("beforeunload", function (e) { if (busy) { e.preventDefault(); e.returnValue = ""; } });
  render();
})();
