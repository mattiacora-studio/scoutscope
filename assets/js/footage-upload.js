/* Scoutscope footage upload: sends the video straight to Scoutscope storage in 50 MB parts. */
(function () {
  var API = "https://scoutscope-order-alert.mattiacora.workers.dev/upload";
  var PART = 50 * 1024 * 1024;
  var PARALLEL = 3;
  var MAX_GB = 9;
  var el = function (id) { return document.getElementById(id); };
  var input = el("footage_file"), pick = el("footage-pick");
  if (!input || !pick) return;
  var box = el("footage-status"), nameEl = el("footage-name"), bar = el("footage-bar"),
      msg = el("footage-msg"), cancelBtn = el("footage-cancel"), hint = el("footage-hint");
  var job = null;
  window.ssFootage = { state: "none" };

  function gb(n) { return n >= 1e9 ? (n / 1e9).toFixed(1) + " GB" : Math.max(1, Math.round(n / 1e6)) + " MB"; }
  function setState(state, text) {
    window.ssFootage.state = state;
    box.hidden = state === "none";
    hint.hidden = state !== "none";
    pick.hidden = state === "uploading" || state === "done";
    pick.textContent = state === "error" ? "Try again" : "Choose video file";
    box.className = "upload-status is-" + state;
    if (text !== undefined) msg.textContent = text;
  }
  function call(path, opts) {
    return fetch(API + path, opts).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (!r.ok) throw new Error(d.error || "Upload failed. Please try again.");
        return d;
      });
    });
  }
  function sendPart(j, n, tries) {
    var start = (n - 1) * PART, blob = j.file.slice(start, Math.min(start + PART, j.file.size));
    var q = "?key=" + encodeURIComponent(j.key) + "&uploadId=" + encodeURIComponent(j.uploadId) + "&n=" + n;
    return new Promise(function (resolve, reject) {
      var x = new XMLHttpRequest();
      j.xhrs.push(x);
      x.open("PUT", API + "/part" + q);
      x.upload.onprogress = function (e) { j.live[n] = e.loaded; draw(j); };
      x.onload = function () {
        var d = {}; try { d = JSON.parse(x.responseText); } catch (e) {}
        if (x.status === 200 && d.etag) { j.live[n] = 0; j.sent += blob.size; draw(j); resolve({ n: n, etag: d.etag }); }
        else reject(new Error(d.error || "part failed"));
      };
      x.onerror = function () { reject(new Error("network")); };
      x.onabort = function () { reject(new Error("cancelled")); };
      x.send(blob);
    }).catch(function (err) {
      j.live[n] = 0;
      if (j.cancelled || tries >= 4) throw err;
      return new Promise(function (r) { setTimeout(r, 2000 * (tries + 1)); }).then(function () { return sendPart(j, n, tries + 1); });
    });
  }
  function draw(j) {
    var live = 0; for (var k in j.live) live += j.live[k];
    var pct = Math.min(99, Math.floor(((j.sent + live) / j.file.size) * 100));
    bar.style.width = pct + "%";
    msg.textContent = "Uploading " + pct + "% of " + gb(j.file.size) + ". Keep this page open.";
  }
  function start(file) {
    if (!consented()) { input.value = ""; if (gate) gate.hidden = false; return; }
    var first = ((el("player_first") || {}).value || "").trim(), last = ((el("player_last") || {}).value || "").trim();
    if (!first || !last) {
      input.value = "";
      setState("error", "Please enter the player's first and last name above first, so we can match the video to them.");
      nameEl.textContent = "";
      var f = el(first ? "player_last" : "player_first");
      if (f) { f.focus({ preventScroll: true }); window.scrollTo({ top: window.scrollY + f.getBoundingClientRect().top - 140, behavior: "smooth" }); }
      return;
    }
    if (file.size > MAX_GB * 1e9) { setState("error", "That file is over " + MAX_GB + " GB. Please paste a link instead."); return; }
    release(); // a retry gives back the space the failed try had reserved
    var j = job = { file: file, sent: 0, live: {}, xhrs: [], parts: [], cancelled: false };
    nameEl.textContent = file.name;
    bar.style.width = "0%";
    setState("uploading", "Starting upload...");
    var player = first + " " + last;
    call("/start", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: file.name, size: file.size, type: file.type, player: player }) })
      .then(function (d) {
        j.key = d.key; j.uploadId = d.uploadId;
        var total = Math.ceil(file.size / PART), next = 1;
        function worker() {
          if (j.cancelled || next > total) return Promise.resolve();
          var n = next++;
          return sendPart(j, n, 0).then(function (p) { j.parts.push(p); return worker(); });
        }
        var ws = []; for (var i = 0; i < PARALLEL; i++) ws.push(worker());
        return Promise.all(ws);
      })
      .then(function () {
        if (j.cancelled) return;
        j.parts.sort(function (a, b) { return a.n - b.n; });
        return call("/done?key=" + encodeURIComponent(j.key) + "&uploadId=" + encodeURIComponent(j.uploadId),
          { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ parts: j.parts }) });
      })
      .then(function () {
        if (j.cancelled || job !== j) return;
        j.finished = true;
        window.ssFootage.key = j.key;
        bar.style.width = "100%";
        setState("done", "Done. Your video is uploaded.");
      })
      .catch(function (err) {
        if (j.cancelled || job !== j) return;
        var m = (err && err.message) || "";
        setState("error", /link instead/.test(m) ? m : "The upload stopped. Check your connection and tap Try again.");
      });
  }
  function release() {
    if (!job) return;
    job.cancelled = true;
    job.xhrs.forEach(function (x) { try { x.abort(); } catch (e) {} });
    if (job.key && !job.finished) {
      fetch(API + "/abort?key=" + encodeURIComponent(job.key) + "&uploadId=" + encodeURIComponent(job.uploadId), { method: "POST", keepalive: true }).catch(function () {});
    }
  }
  function cancel() {
    release();
    job = null; window.ssFootage = { state: "none" }; input.value = "";
    setState("none", "");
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
  input.addEventListener("change", function () { if (input.files && input.files[0]) start(input.files[0]); });
  cancelBtn.addEventListener("click", cancel);
  window.addEventListener("pagehide", function () { if (window.ssFootage.state === "uploading") release(); });
  window.addEventListener("beforeunload", function (e) {
    if (window.ssFootage.state === "uploading") { e.preventDefault(); e.returnValue = ""; }
  });
})();
