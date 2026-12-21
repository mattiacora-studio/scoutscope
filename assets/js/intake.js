/*
  Order form logic.
  Flow: validate -> save the order row -> upload cover photo and footage (resumable) -> record each file -> go to pay.
  The row is saved first so the upload rules can check it exists. If anything fails after the row is saved,
  the form locks and "Try again" continues from where it stopped (no duplicate rows, no re-uploading finished files).
*/
(function () {
  "use strict";

  var C = window.SCOUTSCOPE || {};
  var S = window.SCOUTSCOPE_STATE || {};

  var VIDEO_EXT = /\.(mp4|mov|m4v|mkv|webm)$/i;
  var IMAGE_EXT = /\.(jpe?g|png|webp|heic|heif)$/i;
  var MIME_BY_EXT = {
    mp4: "video/mp4",
    mov: "video/quicktime",
    m4v: "video/x-m4v",
    mkv: "video/x-matroska",
    webm: "video/webm",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    webp: "image/webp",
    heic: "image/heic",
    heif: "image/heif",
  };

  var MAX_FILES = Number(C.maxFiles) || 6;
  var MAX_FILE_BYTES = (Number(C.maxFileGB) || 10) * 1024 * 1024 * 1024;
  var MAX_COVER_BYTES = (Number(C.maxCoverMB) || 25) * 1024 * 1024;

  var form = document.getElementById("order-form");
  if (!form) return;

  function $(id) {
    return document.getElementById(id);
  }

  var lockable = $("lockable");
  var submitBtn = $("submit-btn");
  var submitArea = $("submit-area");
  var formAlert = $("form-alert");
  var setupWarning = $("setup-warning");
  var progressPanel = $("progress-panel");
  var progressTitle = $("progress-title");
  var progressText = $("progress-text");
  var progressError = $("progress-error");
  var overallBar = $("overall-bar");
  var overallTrack = overallBar.parentNode;
  var upList = $("up-list");
  var retryBtn = $("retry-btn");

  var footageInput = $("footage-files");
  var footageZone = $("footage-zone");
  var fileListEl = $("file-list");
  var coverInput = $("cover-file");
  var coverPreview = $("cover-preview");
  var coverImg = $("cover-img");
  var coverName = $("cover-name");
  var coverRemove = $("cover-remove");

  if ($("max-files")) $("max-files").textContent = String(MAX_FILES);

  var footageFiles = [];
  var coverFile = null;
  var coverUrl = null;

  var state = {
    busy: false,
    id: null,
    rowSaved: false,
    row: null,
    items: [], // upload items for this order
    startedUploads: false,
  };

  if (!S.supabaseReady) {
    setupWarning.hidden = false;
    submitBtn.disabled = true;
  }

  // ---------- helpers ----------

  function uuid() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return window.crypto.randomUUID();
    }
    var b = new Uint8Array(16);
    window.crypto.getRandomValues(b);
    b[6] = (b[6] & 0x0f) | 0x40;
    b[8] = (b[8] & 0x3f) | 0x80;
    var h = Array.prototype.map
      .call(b, function (x) {
        return ("0" + x.toString(16)).slice(-2);
      })
      .join("");
    return h.slice(0, 8) + "-" + h.slice(8, 12) + "-" + h.slice(12, 16) + "-" + h.slice(16, 20) + "-" + h.slice(20);
  }

  function fmtSize(bytes) {
    if (bytes >= 1024 * 1024 * 1024) return (bytes / (1024 * 1024 * 1024)).toFixed(1) + " GB";
    if (bytes >= 1024 * 1024) return Math.round(bytes / (1024 * 1024)) + " MB";
    return Math.max(1, Math.round(bytes / 1024)) + " KB";
  }

  function ext(name) {
    var m = /\.([A-Za-z0-9]+)$/.exec(name || "");
    return m ? m[1].toLowerCase() : "";
  }

  function contentTypeFor(file) {
    if (file.type) return file.type;
    return MIME_BY_EXT[ext(file.name)] || "application/octet-stream";
  }

  function safeName(name) {
    var e = ext(name);
    var base = String(name || "file").replace(/\.[A-Za-z0-9]+$/, "");
    base = base.replace(/[^A-Za-z0-9_-]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 60) || "file";
    return e ? base + "." + e : base;
  }

  // All game links go in veo_link, one per line (the column holds 500 characters).
  // Any that do not fit are listed at the top of game_details, so none is lost.
  function linkParts() {
    var stored = [], overflow = [];
    allLinks().forEach(function (l) {
      var next = stored.concat([l]).join("\n");
      if (next.length <= 500) stored.push(l);
      else overflow.push(l);
    });
    return { stored: stored.join("\n"), overflow: overflow };
  }

  function val(id) {
    var el = $(id);
    return el ? String(el.value || "").trim() : "";
  }

  function orNull(s) {
    return s === "" ? null : s;
  }

  function positionBoxes() {
    return Array.prototype.slice.call(form.querySelectorAll('input[name="position"]'));
  }
  function positions() {
    return positionBoxes().filter(function (b) { return b.checked; }).map(function (b) { return b.value; }).join(", ");
  }
  function uploadedKeys() {
    return (window.ssFootage && window.ssFootage.keys) || [];
  }

  // People paste "www.…" or "veo.co/…" as often as full links, so add https:// for them.
  function fixLinkIn(el) {
    var v = String(el.value || "").trim();
    if (!v) return;
    if (/^http:\/\//i.test(v)) v = "https://" + v.slice(7);
    else if (!/^[a-z][a-z0-9+-]*:\/\//i.test(v) && /^[^\s\/]+\.[a-z]{2,}([\/?#:]|$)/i.test(v)) v = "https://" + v;
    el.value = v;
  }
  function linkInputs() {
    return [$("veo_link")].concat(Array.prototype.slice.call(form.querySelectorAll(".extra-link-input")));
  }
  function fixLink() { linkInputs().forEach(fixLinkIn); }
  // Every game link the family entered, one per box, in order.
  function allLinks() {
    return linkInputs().map(function (el) { return String(el.value || "").trim(); }).filter(Boolean);
  }
  $("veo_link").addEventListener("blur", function () { fixLinkIn($("veo_link")); });

  // "Add another game link": one box per game, so families never need a shared folder.
  var MAX_LINKS = 10;
  function renumberLinks() {
    var rows = form.querySelectorAll(".extra-link");
    Array.prototype.forEach.call(rows, function (row, i) {
      row.querySelector("label").textContent = "Game link " + (i + 2);
    });
    $("link-add").hidden = rows.length + 1 >= MAX_LINKS;
    $("veo_link-label").textContent = rows.length ? "Game link 1" : "Game link";
  }
  function addLinkRow(value) {
    var n = form.querySelectorAll(".extra-link").length + 2;
    var id = "game_link_" + Date.now() + "_" + n;
    var row = document.createElement("div");
    row.className = "extra-link";
    var label = document.createElement("label");
    label.setAttribute("for", id);
    var wrap = document.createElement("div");
    wrap.className = "extra-link-row";
    var input = document.createElement("input");
    input.className = "input extra-link-input";
    input.id = id;
    input.type = "text";
    input.inputMode = "url";
    input.setAttribute("autocapitalize", "off");
    input.setAttribute("autocomplete", "off");
    input.spellcheck = false;
    input.maxLength = 490;
    input.placeholder = "Paste your next game link";
    input.value = value || "";
    input.addEventListener("blur", function () { fixLinkIn(input); });
    var remove = document.createElement("button");
    remove.type = "button";
    remove.className = "link-remove";
    remove.textContent = "Remove";
    remove.addEventListener("click", function () {
      row.remove();
      renumberLinks();
      saveDraft();
      $("link-add").focus();
    });
    wrap.appendChild(input);
    wrap.appendChild(remove);
    row.appendChild(label);
    row.appendChild(wrap);
    $("extra-links").appendChild(row);
    renumberLinks();
    return input;
  }
  $("link-add").addEventListener("click", function () {
    addLinkRow("").focus();
  });

  function supabaseBase() {
    return String(C.supabaseUrl || "").replace(/\/+$/, "");
  }

  function storageEndpoint() {
    var base = String(C.storageUrl || "").replace(/\/+$/, "");
    if (!base) {
      base = supabaseBase().replace(/^(https?:\/\/)([^.]+)\.supabase\.co$/i, "$1$2.storage.supabase.co");
    }
    return base + "/storage/v1/upload/resumable";
  }

  function authHeaders(extra) {
    var h = { apikey: C.supabaseKey, Authorization: "Bearer " + C.supabaseKey };
    if (extra) Object.keys(extra).forEach(function (k) { h[k] = extra[k]; });
    return h;
  }

  function utm() {
    var out = {};
    try {
      var p = new URLSearchParams(window.location.search);
      ["utm_source", "utm_medium", "utm_content"].forEach(function (k) {
        var v = p.get(k);
        out[k] = v ? v.slice(0, 100) : null;
      });
    } catch (e) {
      out = { utm_source: null, utm_medium: null, utm_content: null };
    }
    return out;
  }

  // ---------- field errors ----------

  function setError(name, message) {
    var wrap = form.querySelector('[data-field="' + name + '"]');
    var msg = $("err-" + name);
    if (wrap) wrap.classList.toggle("invalid", !!message);
    if (msg) msg.textContent = message || "";
    var control = wrap && wrap.querySelector("input, select, textarea");
    if (control) {
      if (message) control.setAttribute("aria-invalid", "true");
      else control.removeAttribute("aria-invalid");
    }
  }

  function clearErrors() {
    form.querySelectorAll("[data-field]").forEach(function (w) {
      w.classList.remove("invalid");
    });
    form.querySelectorAll(".error-msg").forEach(function (m) {
      m.textContent = "";
    });
    form.querySelectorAll("[aria-invalid]").forEach(function (el) {
      el.removeAttribute("aria-invalid");
    });
    formAlert.hidden = true;
  }

  // Clear an error as the person fixes the field.
  form.addEventListener("input", function (e) {
    if (e.target && e.target.type === "file") return; // file inputs set their own messages
    var wrap = e.target.closest && e.target.closest("[data-field]");
    if (wrap && wrap.classList.contains("invalid")) {
      var name = wrap.getAttribute("data-field");
      setError(name, "");
    }
  });
  form.addEventListener("change", function (e) {
    if (e.target && e.target.type === "file") return;
    var wrap = e.target.closest && e.target.closest("[data-field]");
    if (wrap && wrap.classList.contains("invalid")) {
      setError(wrap.getAttribute("data-field"), "");
    }
  });

  // ---------- footage files ----------

  function fileKey(f) {
    return f.name + "|" + f.size + "|" + f.lastModified;
  }

  function renderFileList() {
    fileListEl.textContent = "";
    footageFiles.forEach(function (f, i) {
      var row = document.createElement("div");
      row.className = "file-item";
      var left = document.createElement("div");
      left.style.minWidth = "0";
      var n = document.createElement("div");
      n.className = "name";
      n.textContent = f.name;
      var s = document.createElement("div");
      s.className = "size";
      s.textContent = fmtSize(f.size);
      left.appendChild(n);
      left.appendChild(s);
      var rm = document.createElement("button");
      rm.type = "button";
      rm.className = "file-remove";
      rm.textContent = "Remove";
      rm.setAttribute("aria-label", "Remove " + f.name);
      rm.addEventListener("click", function () {
        footageFiles.splice(i, 1);
        renderFileList();
        setError("files", "");
        setError("footage", "");
      });
      row.appendChild(left);
      row.appendChild(rm);
      fileListEl.appendChild(row);
    });
  }

  if (footageInput && footageZone) {
  footageInput.addEventListener("change", function () {
    var incoming = Array.prototype.slice.call(footageInput.files || []);
    footageInput.value = "";
    var problems = [];
    incoming.forEach(function (f) {
      var okType = (f.type && f.type.indexOf("video/") === 0) || VIDEO_EXT.test(f.name);
      if (!okType) {
        problems.push(f.name + " is not a video file.");
        return;
      }
      if (f.size === 0) {
        problems.push(f.name + " is empty.");
        return;
      }
      if (f.size > MAX_FILE_BYTES) {
        problems.push(f.name + " is " + fmtSize(f.size) + ", over the " + fmtSize(MAX_FILE_BYTES) + " limit.");
        return;
      }
      if (footageFiles.some(function (x) { return fileKey(x) === fileKey(f); })) return;
      if (footageFiles.length >= MAX_FILES) {
        problems.push("You can upload up to " + MAX_FILES + " files. Use a Veo link for more.");
        return;
      }
      footageFiles.push(f);
    });
    renderFileList();
    setError("footage", "");
    setError("files", problems.join(" "));
  });

  ["dragenter", "dragover"].forEach(function (t) {
    footageZone.addEventListener(t, function () { footageZone.classList.add("dragover"); });
  });
  ["dragleave", "drop"].forEach(function (t) {
    footageZone.addEventListener(t, function () { footageZone.classList.remove("dragover"); });
  });

  }

  // ---------- cover photo ----------

  function clearCover() {
    coverFile = null;
    if (coverUrl) {
      URL.revokeObjectURL(coverUrl);
      coverUrl = null;
    }
    coverImg.removeAttribute("src");
    coverPreview.hidden = true;
    coverInput.value = "";
  }

  coverInput.addEventListener("change", function () {
    var f = coverInput.files && coverInput.files[0];
    if (!f) return;
    var okType = (f.type && f.type.indexOf("image/") === 0) || IMAGE_EXT.test(f.name);
    if (!okType) {
      clearCover();
      setError("cover", "Please choose an image file (JPG, PNG or HEIC).");
      return;
    }
    if (f.size > MAX_COVER_BYTES) {
      clearCover();
      setError("cover", "That photo is " + fmtSize(f.size) + ". The limit is " + fmtSize(MAX_COVER_BYTES) + ".");
      return;
    }
    clearCover();
    coverFile = f;
    coverName.textContent = f.name;
    coverUrl = URL.createObjectURL(f);
    coverImg.onerror = function () {
      coverImg.removeAttribute("src");
      coverImg.style.display = "none";
    };
    coverImg.onload = function () {
      coverImg.style.display = "";
    };
    coverImg.src = coverUrl;
    coverPreview.hidden = false;
    setError("cover", "");
  });

  coverRemove.addEventListener("click", function () {
    clearCover();
    setError("cover", "");
  });

  // ---------- validation ----------

  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  function validate() {
    clearErrors();
    var errors = [];

    function need(id, label) {
      if (!val(id)) {
        errors.push([id, label]);
      }
    }

    need("player_first", "Enter the player's first name.");
    need("player_last", "Enter the player's last name.");
    if (!positions()) errors.push(["position", "Choose at least one position."]);
    need("grad_year", "Choose a year, or Not sure or not applicable.");
    need("jersey", "Enter the jersey number so we can find your player.");
    if (val("jersey") && !/^\d{1,3}$/.test(val("jersey"))) {
      errors.push(["jersey", "Use numbers only, like 7 or 23."]);
    }
    need("club", "Enter the club or team.");
    need("parent_name", "Enter your full name.");

    var email = val("parent_email");
    if (!email) errors.push(["parent_email", "Enter an email address."]);
    else if (!EMAIL_RE.test(email)) errors.push(["parent_email", "That email does not look right. Check for typos."]);

    var phone = val("parent_phone");
    if (phone && phone.replace(/\D/g, "").length < 7) errors.push(["parent_phone", "That phone number looks too short."]);

    var gpa = val("gpa");
    if (gpa) {
      var g = Number(gpa);
      if (!/^\d(\.\d{1,2})?$/.test(gpa) || isNaN(g) || g < 0 || g > 5) {
        errors.push(["gpa", "Enter a GPA between 0 and 5, like 3.8."]);
      }
    }

    var ig = val("player_instagram").replace(/^@/, "");
    if (ig && !/^[A-Za-z0-9._]{1,30}$/.test(ig)) {
      errors.push(["player_instagram", "Enter just the handle, like scoutscopefc."]);
    }

    fixLink();
    var links = allLinks();
    var veo = links.length ? links[0] : "";
    var badAt = -1;
    links.forEach(function (link, i) {
      if (badAt >= 0) return;
      var urlOk = false;
      try {
        var u = new URL(link);
        urlOk = u.protocol === "https:" && u.hostname.indexOf(".") > 0 && !/\s/.test(link);
      } catch (e) {
        urlOk = false;
      }
      if (!urlOk) badAt = i;
    });
    if (badAt >= 0) {
      errors.push(["veo_link", (links.length > 1 ? "Link " + (badAt + 1) + " does" : "That does") + " not look like a link. Copy it from your browser and paste it here."]);
    }

    var up = window.ssFootage || {};
    if (up.state === "uploading") {
      errors.push(["veo_link", "Your video is still uploading. Please wait until it says done, then submit."]);
    } else if (up.state === "error") {
      errors.push(["veo_link", "One of your videos did not upload. Tap Try again or Remove next to it."]);
    } else if (!veo && footageFiles.length === 0 && up.state !== "done") {
      errors.push(["veo_link", "Paste a link to your game footage, or upload the video file below."]);
    }

    if (!$("consent_guardian").checked) {
      errors.push(["consent_guardian", "Please confirm this so we can use the footage to make the video."]);
    }

    // Open the optional section if something inside it needs fixing.
    errors.forEach(function (e) {
      var el = $(e[0]) || (e[0] === "cover" ? coverInput : null);
      var box = el && el.closest("details");
      if (box) box.open = true;
    });

    errors.forEach(function (e) {
      if (e[0] === "footage") {
        $("err-footage").textContent = e[1];
      } else {
        setError(e[0], e[1]);
      }
    });

    if (errors.length) {
      formAlert.textContent = "Please fix the " + errors.length + " highlighted " + (errors.length === 1 ? "item" : "items") + " and try again.";
      formAlert.hidden = false;
      var first = errors[0][0];
      var target =
        first === "footage"
          ? $("veo_link")
          : first === "cover"
          ? coverInput
          : $(first);
      if (target) {
        var more = target.closest("details");
        if (more) more.open = true;
        target.focus({ preventScroll: true });
        var tr = target.getBoundingClientRect();
        window.scrollTo({ top: window.scrollY + tr.top - 140, behavior: "smooth" });
      }
      return false;
    }
    return true;
  }

  // ---------- network ----------

  function describeHttp(status, body) {
    if (status === 401 || status === 403) {
      return "The server refused the request (" + status + "). This is a site setup problem, not something you did.";
    }
    if (status === 413) return "That file is larger than this site allows (413).";
    if (status >= 500) return "The server had a problem (" + status + "). Please try again in a minute.";
    var detail = "";
    try {
      var j = JSON.parse(body);
      if (j && (j.message || j.error)) detail = " " + String(j.message || j.error).slice(0, 140);
    } catch (e) {
      /* ignore */
    }
    return "We could not save your order (" + status + ")." + detail;
  }

  function post(path, payload) {
    var ctrl = typeof AbortController === "function" ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 30000) : null;
    return fetch(supabaseBase() + "/rest/v1/" + path, {
      method: "POST",
      headers: authHeaders({ "Content-Type": "application/json", Prefer: "return=minimal" }),
      body: JSON.stringify(payload),
      signal: ctrl ? ctrl.signal : undefined,
    })
      .then(function (res) {
        if (timer) clearTimeout(timer);
        if (res.ok) return;
        return res.text().then(function (t) {
          var err = new Error(describeHttp(res.status, t));
          err.status = res.status;
          throw err;
        });
      })
      .catch(function (e) {
        if (timer) clearTimeout(timer);
        if (e && e.status) throw e;
        var err = new Error("We could not reach the server. Check your connection and try again.");
        err.network = true;
        throw err;
      });
  }

  function tusStatus(e) {
    try {
      return e && e.originalResponse ? e.originalResponse.getStatus() : 0;
    } catch (x) {
      return 0;
    }
  }

  function tusMessage(e) {
    var s = tusStatus(e);
    if (s) return describeHttp(s, "");
    return "The upload was interrupted. Check your connection and try again.";
  }

  function startUpload(item, onProgress) {
    return new Promise(function (resolve, reject) {
      if (!item.upload) {
        item.upload = new window.tus.Upload(item.file, {
          endpoint: storageEndpoint(),
          retryDelays: [0, 3000, 5000, 10000, 20000],
          headers: { apikey: C.supabaseKey, authorization: "Bearer " + C.supabaseKey },
          uploadDataDuringCreation: true,
          removeFingerprintOnSuccess: true,
          storeFingerprintForResuming: false,
          chunkSize: 6 * 1024 * 1024,
          metadata: {
            bucketName: C.bucket || "footage",
            objectName: item.path,
            contentType: item.type,
            cacheControl: "3600",
          },
          onProgress: function (sent) {
            onProgress(sent);
          },
          onError: function (err) {
            item.reject && item.reject(err);
          },
          onSuccess: function () {
            item.resolve && item.resolve();
          },
        });
      }
      item.resolve = resolve;
      item.reject = reject;
      item.upload.start();
    });
  }

  function recordFile(item) {
    return post("submission_files", {
      submission_id: state.id,
      kind: item.kind,
      path: item.path,
      original_name: item.file.name.slice(0, 200),
      size_bytes: item.file.size,
      content_type: item.type,
    });
  }

  // ---------- progress UI ----------

  function buildProgressUI() {
    upList.textContent = "";
    state.items.forEach(function (item) {
      var wrap = document.createElement("div");
      wrap.className = "up-item";
      var row = document.createElement("div");
      row.className = "row";
      var name = document.createElement("span");
      name.textContent = (item.kind === "cover" ? "Cover photo: " : "") + item.file.name;
      var pct = document.createElement("span");
      pct.textContent = "Waiting";
      row.appendChild(name);
      row.appendChild(pct);
      var bar = document.createElement("div");
      bar.className = "bar";
      var fill = document.createElement("i");
      bar.appendChild(fill);
      wrap.appendChild(row);
      wrap.appendChild(bar);
      upList.appendChild(wrap);
      item.ui = { wrap: wrap, pct: pct, fill: fill };
    });
  }

  function updateItemUI(item) {
    if (!item.ui) return;
    var p = item.file.size ? Math.min(100, Math.floor((item.sent / item.file.size) * 100)) : 0;
    if (item.done) p = 100;
    item.ui.fill.style.width = p + "%";
    item.ui.pct.textContent = item.done ? "Done" : item.failed ? "Stopped" : item.active ? p + "%" : "Waiting";
    item.ui.wrap.classList.toggle("failed", !!item.failed);
  }

  function updateOverall() {
    var total = 0;
    var sent = 0;
    state.items.forEach(function (i) {
      total += i.file.size;
      sent += i.done ? i.file.size : Math.min(i.sent, i.file.size);
    });
    var p = total ? Math.floor((sent / total) * 100) : 100;
    overallBar.style.width = p + "%";
    overallTrack.setAttribute("aria-valuenow", String(p));
    if (state.items.length) {
      progressText.textContent = "Uploaded " + fmtSize(sent) + " of " + fmtSize(total) + ". Keep this page open until it finishes.";
    }
  }

  function showError(message, canRetry) {
    progressError.textContent = message;
    progressError.hidden = false;
    retryBtn.hidden = !canRetry;
  }

  // ---------- main flow ----------

  function buildRow() {
    var ig = val("player_instagram").replace(/^@/, "");
    var gradRaw = val("grad_year");
    var tracking = utm();
    return {
      id: state.id,
      player_first: val("player_first"),
      player_last: val("player_last"),
      position: positions(),
      grad_year: gradRaw && gradRaw !== "unsure" ? Number(gradRaw) : null,
      club: val("club"),
      jersey: val("jersey"),
      gpa: val("gpa") ? Number(val("gpa")) : null,
      height: orNull(val("height")),
      foot: orNull(val("foot")),
      player_instagram: orNull(ig),
      achievements: orNull(val("achievements")),
      veo_link: orNull(linkParts().stored),
      game_details: orNull(linkParts().overflow.map(function (l) { return "[Game link: " + l + "] "; }).join("") + uploadedKeys().map(function (k) { return "[Uploaded file: " + k + "] "; }).join("") + val("game_details")),
      parent_name: val("parent_name"),
      parent_email: val("parent_email"),
      parent_phone: orNull(val("parent_phone")),
      consent_guardian: true,
      consent_feature: $("consent_feature").checked,
      utm_source: tracking.utm_source,
      utm_medium: tracking.utm_medium,
      utm_content: tracking.utm_content,
    };
  }

  function buildItems() {
    var items = [];
    var n = 0;
    if (coverFile) {
      items.push({
        kind: "cover",
        file: coverFile,
        type: contentTypeFor(coverFile),
        path: state.id + "/cover-" + safeName(coverFile.name),
        sent: 0,
        done: false,
        recorded: false,
      });
    }
    footageFiles.forEach(function (f) {
      n += 1;
      items.push({
        kind: "footage",
        file: f,
        type: contentTypeFor(f),
        path: state.id + "/footage-" + n + "-" + safeName(f.name),
        sent: 0,
        done: false,
        recorded: false,
      });
    });
    return items;
  }

  function finish() {
    try {
      window.sessionStorage.setItem(
        "scoutscope_order",
        JSON.stringify({
          id: state.id,
          player: state.row.player_first + " " + state.row.player_last,
          email: state.row.parent_email,
        })
      );
    } catch (e) {
      /* storage can be blocked, pay page still works with just the id */
    }
    progressTitle.textContent = "Saved. Taking you to secure checkout";
    progressText.textContent = "Your details and footage are saved.";
    window.removeEventListener("beforeunload", warnLeave);
    if (window.ssTrack) window.ssTrack("order_submit");
    window.location.href = checkoutUrl();
  }

  // Straight to Stripe. pay stays as the fallback and for links sent in reminders.
  function checkoutUrl() {
    var fallback = "pay?ref=" + encodeURIComponent(state.id);
    if (!S.stripeReady) return fallback;
    try {
      var u = new URL(C.stripePaymentLink);
      u.searchParams.set("client_reference_id", state.id);
      u.searchParams.set("prefilled_email", state.row.parent_email);
      return u.toString();
    } catch (e) {
      return fallback;
    }
  }

  function warnLeave(e) {
    if (state.busy) {
      e.preventDefault();
      e.returnValue = "";
    }
  }

  function run() {
    state.busy = true;
    window.addEventListener("beforeunload", warnLeave);
    progressError.hidden = true;
    retryBtn.hidden = true;
    submitArea.hidden = true;
    progressPanel.hidden = false;
    progressTitle.textContent = "Saving your order";

    var chain = Promise.resolve();

    if (!state.rowSaved) {
      progressText.textContent = "Saving your details...";
      chain = chain.then(function () {
        return post("submissions", state.row).then(function () {
          state.rowSaved = true;
          keepForEdit();
          dropDraft();
          lockable.disabled = true;
        });
      });
    }

    state.items.forEach(function (item) {
      chain = chain.then(function () {
        if (item.done && item.recorded) return;
        item.failed = false;
        item.active = true;
        updateItemUI(item);
        var step = item.done
          ? Promise.resolve()
          : startUpload(item, function (sent) {
              item.sent = sent;
              updateItemUI(item);
              updateOverall();
            }).then(
              function () {
                item.done = true;
                item.sent = item.file.size;
                updateItemUI(item);
                updateOverall();
              },
              function (err) {
                var e = new Error(tusMessage(err));
                e.upload = true;
                throw e;
              }
            );
        return step
          .then(function () {
            return recordFile(item);
          })
          .then(function () {
            item.recorded = true;
          })
          .catch(function (e) {
            item.failed = true;
            item.active = false;
            updateItemUI(item);
            throw e;
          });
      });
    });

    return chain
      .then(function () {
        finish();
      })
      .catch(function (e) {
        state.busy = false;
        window.removeEventListener("beforeunload", warnLeave);
        if (!state.rowSaved) {
          // Nothing was saved yet. Unlock the form so they can fix things and resubmit.
          progressPanel.hidden = true;
          submitArea.hidden = false;
          formAlert.textContent = e.message || "Something went wrong. Please try again.";
          formAlert.hidden = false;
          formAlert.scrollIntoView({ block: "center", behavior: "smooth" });
          return;
        }
        progressTitle.textContent = "Your details are saved";
        showError((e.message || "Something went wrong.") + " Your details are saved, so you will not need to fill the form again. Tap Try again to continue.", true);
        retryBtn.focus();
      });
  }

  retryBtn.addEventListener("click", function () {
    if (!state.busy) run();
  });

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (state.busy) return;
    if (!S.supabaseReady) return;

    // Honeypot: bots fill hidden fields. Pretend it worked so they move on.
    if (val("company_website")) {
      window.location.href = "thanks";
      return;
    }

    if (!validate()) return;

    if (!state.rowSaved) {
      state.id = uuid();
      state.row = buildRow();
      state.items = buildItems();
      buildProgressUI();
      updateOverall();
      if (!state.items.length) {
        overallBar.style.width = "100%";
        progressText.textContent = "Saving your details...";
      }
    }
    run();
  });

  // Back button from checkout: show the pay page, so the order is not sent twice.
  window.addEventListener("pageshow", function (e) {
    if (e.persisted && state.rowSaved) window.location.replace("pay?ref=" + encodeURIComponent(state.id));
  });

  // ---------- saved draft ----------
  // Answers stay in this browser for 7 days, so someone who leaves can come back and finish.
  var DRAFT = "scoutscope_draft";
  var DRAFT_FIELDS = ["player_first", "player_last", "grad_year", "jersey", "club", "veo_link", "game_details", "gpa", "height", "foot", "player_instagram", "achievements", "parent_name", "parent_email", "parent_phone"];

  function buildDraft() {
    var extras = Array.prototype.map.call(form.querySelectorAll(".extra-link-input"), function (el) { return String(el.value || "").trim(); });
    var d = { at: Date.now(), fields: {}, positions: positions(), uploads: (window.ssFootage && window.ssFootage.list) ? window.ssFootage.list() : [], links: extras };
    var any = d.positions !== "" || d.uploads.length > 0 || extras.some(Boolean);
    DRAFT_FIELDS.forEach(function (id) {
      var v = val(id);
      if (v) { d.fields[id] = v; any = true; }
    });
    return any ? d : null;
  }
  function saveDraft() {
    if (state.rowSaved) return;
    var d = buildDraft();
    try {
      if (d) window.localStorage.setItem(DRAFT, JSON.stringify(d));
      else window.localStorage.removeItem(DRAFT);
    } catch (e) { /* private browsing: nothing to save */ }
  }
  function dropDraft() {
    try { window.localStorage.removeItem(DRAFT); } catch (e) {}
  }
  // "Edit details" on the pay page: keep a copy of the sent answers for this tab only,
  // so start?edit=1 can fill the form again instead of showing it empty.
  var EDIT = "scoutscope_edit";
  function keepForEdit() {
    try {
      var d = buildDraft();
      if (d) window.sessionStorage.setItem(EDIT, JSON.stringify(d));
    } catch (e) { /* storage blocked: the form just opens empty */ }
  }
  (function restoreDraft() {
    var d = null;
    var editing = false;
    try { d = JSON.parse(window.localStorage.getItem(DRAFT) || "null"); } catch (e) {}
    if (!d && /[?&]edit=1(&|$)/.test(window.location.search)) {
      try { d = JSON.parse(window.sessionStorage.getItem(EDIT) || "null"); } catch (e) {}
      editing = !!d;
    }
    if (!d || !d.at || Date.now() - d.at > 7 * 24 * 3600 * 1000) { dropDraft(); return; }
    DRAFT_FIELDS.forEach(function (id) {
      if (d.fields && d.fields[id] && $(id)) $(id).value = d.fields[id];
    });
    if (Array.isArray(d.links)) d.links.slice(0, MAX_LINKS - 1).forEach(function (l) { addLinkRow(String(l || "")); });
    var picked = String(d.positions || "").split(", ");
    positionBoxes().forEach(function (b) { b.checked = picked.indexOf(b.value) >= 0; });
    if (d.uploads && d.uploads.length && window.ssFootage && window.ssFootage.restore) window.ssFootage.restore(d.uploads);
    if (["gpa", "height", "foot", "player_instagram", "achievements"].some(function (id) { return val(id); })) $("more-details").open = true;
    if (editing) {
      $("draft-note").querySelector("span").textContent = "Your answers are filled in. Change what you need, then tap Continue to payment again.";
      saveDraft();
    }
    $("draft-note").hidden = false;
  })();
  form.addEventListener("input", saveDraft);
  form.addEventListener("change", saveDraft);
  document.addEventListener("ss:footage", saveDraft);
  $("draft-clear").addEventListener("click", function () {
    dropDraft();
    try { window.sessionStorage.removeItem(EDIT); } catch (e) {}
    window.location.replace("start");
  });
  // Position dropdown: show what is picked, close on outside tap or Escape.
  (function () {
    var drop = $("pos-drop"), label = $("pos-summary");
    function show() { label.textContent = positions() || "Choose one or more"; }
    drop.addEventListener("change", show);
    document.addEventListener("click", function (e) { if (!drop.contains(e.target)) drop.open = false; });
    drop.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { drop.open = false; drop.querySelector("summary").focus(); }
    });
    show();
  })();
  (function () {
    function only(id, re, max) {
      var el = document.getElementById(id);
      if (!el) return;
      el.removeAttribute("maxlength");
      el.addEventListener("input", function () {
        var d = el.value.replace(re, "").slice(0, max);
        if (d !== el.value) el.value = d;
      });
    }
    only("jersey", /\D+/g, 3);
    only("gpa", /[^0-9.]+/g, 4);
  })();
})();
