/*
  Our own simple visit count. No cookies, no third parties.
  Your browser keeps a random ID (local storage) so we can count people who come back.
  It has no name or email. It is not linked to an order. See privacy.
  Off when: Do Not Track or Global Privacy Control is on, the visitor turned it off, or on localhost.
*/
(function () {
  "use strict";
  var C = window.SCOUTSCOPE || {};
  var VID = "ss_vid", OFF = "ss_optout", SRC = "ss_src";
  var ready = C.supabaseUrl && C.supabaseKey && !/YOUR-/i.test(C.supabaseUrl + C.supabaseKey);
  var local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);

  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } }
  function optedOut() {
    return store(OFF) === "1" || navigator.doNotTrack === "1" || window.doNotTrack === "1" || navigator.globalPrivacyControl === true;
  }
  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    var b = new Uint8Array(16); crypto.getRandomValues(b);
    b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
    var h = Array.prototype.map.call(b, function (x) { return ("0" + x.toString(16)).slice(-2); }).join("");
    return h.slice(0, 8) + "-" + h.slice(8, 12) + "-" + h.slice(12, 16) + "-" + h.slice(16, 20) + "-" + h.slice(20);
  }
  function visitor() {
    var v = store(VID);
    if (!v || !/^[0-9a-f-]{36}$/.test(v)) { v = uuid(); store(VID, v); }
    return /^[0-9a-f-]{36}$/.test(store(VID) || "") ? v : null;
  }
  // Where the visitor came from: a utm_source tag, else the referring site, else direct. Kept for the visit.
  function source() {
    var s = null;
    try { s = sessionStorage.getItem(SRC); } catch (e) {}
    if (s) return s;
    var m = /[?&]utm_source=([^&]+)/.exec(location.search);
    if (m) s = decodeURIComponent(m[1].replace(/\+/g, " "));
    else if (document.referrer) {
      try { var h = new URL(document.referrer).hostname.replace(/^www\./, ""); if (h && h !== location.hostname.replace(/^www\./, "")) s = h; } catch (e) {}
    }
    s = (s || "direct").slice(0, 100);
    try { sessionStorage.setItem(SRC, s); } catch (e) {}
    return s;
  }
  function send(event, detail) {
    if (!ready || local || optedOut()) return;
    var v = visitor();
    if (!v) return;
    var body = {
      visitor: v,
      event: event,
      path: (location.pathname.replace(/\.html$/, "").replace(/\/index$/, "/") || "/").slice(0, 100),
      source: source(),
      detail: detail ? String(detail).slice(0, 100) : null,
    };
    try {
      fetch(C.supabaseUrl + "/rest/v1/events", {
        method: "POST",
        keepalive: true,
        headers: { apikey: C.supabaseKey, Authorization: "Bearer " + C.supabaseKey, "Content-Type": "application/json", Prefer: "return=minimal" },
        body: JSON.stringify(body),
      }).catch(function () {});
    } catch (e) {}
  }
  window.ssTrack = send;

  // Privacy page switch
  document.querySelectorAll("[data-track-optout]").forEach(function (btn) {
    var note = document.querySelector("[data-track-status]");
    function paint() {
      var off = store(OFF) === "1";
      btn.textContent = off ? "Turn visit counting back on" : "Turn off visit counting on this device";
      if (note) note.textContent = navigator.doNotTrack === "1" || navigator.globalPrivacyControl === true
        ? "Your browser's privacy setting already turns it off."
        : (off ? "It is off on this device." : "");
    }
    btn.addEventListener("click", function () {
      if (store(OFF) === "1") store(OFF, null); else { store(OFF, "1"); store(VID, null); }
      paint();
    });
    paint();
  });

  send("view");
})();
