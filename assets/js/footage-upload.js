/* Scoutscope footage upload: sends videos straight to Scoutscope storage in 50 MB parts, one file at a time. */
(function () {
  var API = "https://scoutscope-order-alert.mattiacora.workers.dev/upload";
  var PART = 50 * 1024 * 1024;
  var PARALLEL = 3;
  var TOTAL_GB = 50;    // all of one order's videos together
  var MAX_FILES = 10;
  var el = function (id) { return document.getElementById(id); };
  var input = el("footage_file"), pick = el("footage-pick");
  if (!input || !pick) return;
  var list = el("footage-list"), note = el("footage-msg");
  var items = []; // { name, size, file, status: queued | uploading | done | error, key, attempt }

  function gb(n) { return n >= 1e9 ? (n / 1e9).toFixed(1) + " GB" : Math.max(1, Math.round(n / 1e6)) + " MB"; }
  function say(text) { note.textContent = text || ""; note.hidden = !text; }
  function has(status) { return items.some(function (i) { return i.status === status; }); }
  function playerName() {
    return (((el("player_first") || {}).value || "").trim() + " " + ((el("player_last") || {}).value || "").trim()).trim();
  }

  var api = window.ssFootage = {
    state: "none",
    keys: [],
    list: function () {
      return items.filter(function (i) { return i.status === "done"; })
        .map(function (i) { return { name: i.name, size: i.size, key: i.key }; });
    },
    restore: function (saved) {
      saved.forEach(function (s) {
        if (!s || !s.key || !s.name) return;
        var item = { name: String(s.name), size: Number(s.size) || 0, key: String(s.key), status: "done" };
        items.push(item);
        addRow(item);
        paint(item, 100, "Done. This video is uploaded.");
      });
      update();
    },
  };

  function update() {
    api.keys = api.list().map(function (i) { return i.key; });
    api.state = has("uploading") || has("queued") ? "uploading" : has("error") ? "error" : has("done") ? "done" : "none";
    pick.textContent = items.length ? "Add another video" : "Choose video files";
    document.dispatchEvent(new Event("ss:footage"));
  }

  function button(cls, text, onClick) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = cls;
    b.textContent = text;
    b.addEventListener("click", onClick);
    return b;
  }

  function addRow(item) {
    var li = document.createElement("li");
    var name = document.createElement("p");
    name.className = "upload-name";
    name.textContent = item.name;
    var track = document.createElement("div");
    track.className = "upload-bar";
    track.setAttribute("aria-hidden", "true");
    var bar = document.createElement("span");
    track.appendChild(bar);
    var msg = document.createElement("p");
    msg.className = "hint";
    var actions = document.createElement("div");
    actions.className = "upload-actions";
    var retry = button("file-retry", "Try again", function () {
      release(item);
      item.key = null;
      item.status = "queued";
      paint(item, 0, "Waiting...");
      update();
      next();
    });
    var remove = button("file-remove", "Remove", function () {
      release(item);
      items.splice(items.indexOf(item), 1);
      li.remove();
      say("");
      update();
      next();
    });
    remove.setAttribute("aria-label", "Remove " + item.name);
    actions.appendChild(retry);
    actions.appendChild(remove);
    li.appendChild(name);
    li.appendChild(track);
    li.appendChild(msg);
    li.appendChild(actions);
    list.appendChild(li);
    item.ui = { li: li, bar: bar, msg: msg, retry: retry };
  }

  function paint(item, pct, text) {
    item.ui.li.className = "upload-status is-" + item.status;
    item.ui.bar.style.width = pct + "%";
    item.ui.msg.textContent = text;
    item.ui.retry.hidden = item.status !== "error";
  }

  function call(path, opts) {
    return fetch(API + path, opts).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (!r.ok) throw new Error(d.error || "Upload failed. Please try again.");
        return d;
      });
    });
  }
  function ids(a) {
    return "?key=" + encodeURIComponent(a.key) + "&uploadId=" + encodeURIComponent(a.uploadId) + "&size=" + a.file.size;
  }
  function draw(item, a) {
    if (a.cancelled) return;
    var live = 0; for (var k in a.live) live += a.live[k];
    var pct = Math.min(99, Math.floor(((a.sent + live) / a.file.size) * 100));
    paint(item, pct, "Uploading " + pct + "% of " + gb(a.file.size) + ". Keep this page open.");
  }
  function sendPart(item, a, n, tries) {
    var start = (n - 1) * PART, blob = a.file.slice(start, Math.min(start + PART, a.file.size));
    return new Promise(function (resolve, reject) {
      var x = new XMLHttpRequest();
      a.xhrs.push(x);
      x.open("PUT", API + "/part" + ids(a) + "&n=" + n);
      x.upload.onprogress = function (e) { a.live[n] = e.loaded; draw(item, a); };
      x.onload = function () {
        var d = {}; try { d = JSON.parse(x.responseText); } catch (e) {}
        if (x.status === 200 && d.etag) { a.live[n] = 0; a.sent += blob.size; draw(item, a); resolve({ n: n, etag: d.etag }); }
        else reject(new Error(d.error || "part failed"));
      };
      x.onerror = function () { reject(new Error("network")); };
      x.onabort = function () { reject(new Error("cancelled")); };
      x.send(blob);
    }).catch(function (err) {
      a.live[n] = 0;
      if (a.cancelled || tries >= 4) throw err;
      return new Promise(function (r) { setTimeout(r, 2000 * (tries + 1)); }).then(function () { return sendPart(item, a, n, tries + 1); });
    });
  }

  function upload(item) {
    var a = item.attempt = { file: item.file, sent: 0, live: {}, xhrs: [], parts: [], cancelled: false };
    item.status = "uploading";
    paint(item, 0, "Starting upload...");
    update();
    call("/start", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: a.file.name, size: a.file.size, type: a.file.type, player: playerName() }) })
      .then(function (d) {
        a.key = d.key; a.uploadId = d.uploadId;
        if (a.cancelled) { abort(a); return; }
        var total = Math.ceil(a.file.size / PART), part = 1;
        function worker() {
          if (a.cancelled || part > total) return Promise.resolve();
          var n = part++;
          return sendPart(item, a, n, 0).then(function (p) { a.parts.push(p); return worker(); });
        }
        var ws = []; for (var i = 0; i < PARALLEL; i++) ws.push(worker());
        return Promise.all(ws);
      })
      .then(function () {
        if (a.cancelled) return;
        a.parts.sort(function (x, y) { return x.n - y.n; });
        return call("/done" + ids(a),
          { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ parts: a.parts }) });
      })
      .then(function () {
        if (a.cancelled) return;
        a.finished = true;
        item.key = a.key;
        item.status = "done";
        paint(item, 100, "Done. This video is uploaded.");
        update();
        next();
      })
      .catch(function (err) {
        if (a.cancelled) return;
        a.xhrs.forEach(function (x) { try { x.abort(); } catch (e) {} });
        var m = (err && err.message) || "";
        item.status = "error";
        paint(item, 0, /link instead/.test(m) ? m : "The upload stopped. Check your connection and tap Try again.");
        update();
        next();
      });
  }

  function next() {
    if (has("uploading")) return;
    for (var i = 0; i < items.length; i++) {
      if (items[i].status === "queued") { upload(items[i]); return; }
    }
  }

  function abort(a) {
    if (a.key && !a.finished) fetch(API + "/abort" + ids(a), { method: "POST", keepalive: true }).catch(function () {});
  }
  // Give back the storage space held by an upload that will not finish.
  function release(item) {
    var a = item.attempt;
    if (!a) return;
    a.cancelled = true;
    a.xhrs.forEach(function (x) { try { x.abort(); } catch (e) {} });
    abort(a);
    item.attempt = null;
  }

  function add(files) {
    say("");
    var first = ((el("player_first") || {}).value || "").trim(), last = ((el("player_last") || {}).value || "").trim();
    if (!first || !last) {
      say("Please enter the player's first and last name above first, so we can match the video to them.");
      var f = el(first ? "player_last" : "player_first");
      if (f) { f.focus({ preventScroll: true }); window.scrollTo({ top: window.scrollY + f.getBoundingClientRect().top - 140, behavior: "smooth" }); }
      return;
    }
    var total = items.reduce(function (sum, i) { return sum + i.size; }, 0);
    var skipped = [];
    files.forEach(function (file) {
      if (!file.size || items.some(function (i) { return i.name === file.name && i.size === file.size; })) return;
      if (items.length >= MAX_FILES || total + file.size > TOTAL_GB * 1e9) { skipped.push(file.name); return; }
      total += file.size;
      var item = { name: file.name, size: file.size, file: file, status: "queued" };
      items.push(item);
      addRow(item);
      paint(item, 0, "Waiting...");
    });
    if (skipped.length) say("Not added: " + skipped.join(", ") + ". Uploads can be up to " + TOTAL_GB + " GB in total. Put the rest in a Google Drive or Dropbox folder and paste its link above.");
    update();
    next();
  }

  var consent = el("consent_guardian"), gate = el("footage-consent-wrap"), gateBox = el("footage_consent");
  function consented() { return !consent || consent.checked; }
  pick.addEventListener("click", function () {
    if (!consented() && gate) { gate.hidden = false; gateBox.focus(); return; }
    input.click();
  });
  if (gateBox) gateBox.addEventListener("change", function () {
    if (!gateBox.checked) return;
    consent.checked = true;
    consent.dispatchEvent(new Event("change", { bubbles: true }));
    gate.hidden = true;
    gateBox.checked = false;
    input.click();
  });
  input.addEventListener("change", function () {
    var files = Array.prototype.slice.call(input.files || []);
    input.value = "";
    if (files.length && consented()) add(files);
  });
  window.addEventListener("pagehide", function () {
    items.forEach(function (i) { if (i.status !== "done") release(i); });
  });
  window.addEventListener("beforeunload", function (e) {
    if (api.state === "uploading") { e.preventDefault(); e.returnValue = ""; }
  });
})();
