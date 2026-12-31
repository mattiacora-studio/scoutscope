/* Training plan enquiry: check the fields, send them to the order Worker (it emails Mattia), say thank you. */
(function () {
  "use strict";
  var C = window.SCOUTSCOPE || {};
  var API = "https://scoutscope-order-alert.mattiacora.workers.dev/training";
  var form = document.getElementById("ask-form");
  if (!form) return;
  var alertBox = document.getElementById("ask-alert");
  var send = document.getElementById("ask-send");
  var done = document.getElementById("ask-done");

  function val(n) { return form.elements[n].value.trim(); }
  var rules = {
    contact_name: function (v) { return v ? "" : "Add your name."; },
    contact_email: function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? "" : "Add an email we can reply to, like name@example.com."; },
    player_name: function (v) { return v ? "" : "Add the player\u2019s first name."; },
    player_age: function (v) { return /^\d{1,2}$/.test(v) && +v >= 5 && +v <= 60 ? "" : "Add their age as a number, like 15."; },
    position: function (v) { return v ? "" : "Add the position they play most."; },
    goal: function (v) { return v ? "" : "Tell us one thing they want to work on."; },
    footage_link: function (v) { return !v || /^https:\/\/\S+\.\S+/i.test(v) ? "" : "Links start with https://. You can also leave this empty."; },
    consent: function () { return form.elements.consent.checked ? "" : "Please tick this box so we can reply."; }
  };
  function check(n) {
    var msg = rules[n](n === "consent" ? "" : val(n));
    var field = form.querySelector('[data-field="' + n + '"]');
    field.classList.toggle("invalid", !!msg);
    document.getElementById("ask-err-" + n).textContent = msg;
    form.elements[n].setAttribute("aria-invalid", msg ? "true" : "false");
    return !msg;
  }
  Object.keys(rules).forEach(function (n) {
    form.elements[n].addEventListener(n === "consent" ? "change" : "input", function () {
      if (this.getAttribute("aria-invalid") === "true") check(n);
    });
  });

  function save(row) {
    var ctrl = typeof AbortController === "function" ? new AbortController() : null;
    var timer = ctrl && setTimeout(function () { ctrl.abort(); }, 30000);
    return fetch(API, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(row),
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (r) { clearTimeout(timer); if (!r.ok) throw new Error(String(r.status)); });
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (send.disabled) return;
    alertBox.hidden = true;
    var bad = Object.keys(rules).filter(function (n) { return !check(n); });
    if (bad.length) { form.elements[bad[0]].focus(); return; }
    var email = val("contact_email");
    if (val("website")) return; // filled in by a bot
    send.disabled = true;
    send.textContent = "Sending";
    save({
      contact_name: val("contact_name"), contact_email: email, player_name: val("player_name"),
      player_age: +val("player_age"), position: val("position"), goal: val("goal"),
      footage_link: val("footage_link") || null, consent: true
    }).then(function () {
      document.getElementById("ask-done-email").textContent = email;
      form.hidden = true;
      done.hidden = false;
      done.focus();
    }).catch(function () {
      send.disabled = false;
      send.textContent = "Send";
      alertBox.textContent = "That didn\u2019t send. Check your connection and try again, or email " + (C.contactEmail || "us") + ".";
      alertBox.hidden = false;
    });
  });
})();
