/* Community page: send a clip, or put a player forward for a feature.
   DRAFT: sending is not connected yet. Nothing typed or chosen here leaves the browser. */
(function () {
  "use strict";
  var form = document.getElementById("community-form");
  if (!form) return;
  var $ = function (id) { return document.getElementById(id); };
  var val = function (id) { return $(id).value.trim(); };
  var picked = function (name) { var r = form.querySelector('input[name="' + name + '"]:checked'); return r ? r.value : ""; };
  var QUESTIONS = ["q_start", "q_memory", "q_player", "q_now", "q_five"];

  function render() {
    var who = picked("who"), clip = picked("kind") === "clip", ready = who === "parent" || who === "adult";
    $("ask").hidden = who !== "minor";
    $("rest").hidden = !ready;
    $("part-clip").hidden = !clip;
    $("part-feature").hidden = clip;
    $("send").textContent = clip ? "Send my clip" : "Put this player forward";
    $("ok_post-text").textContent = (who === "adult"
      ? "I am the player and I am 18 or older. "
      : "I am this player's parent or legal guardian, and the player is 13 or older. ")
      + "Scoutscope may post what I am sending, as described above, after I say yes to the finished post.";
  }

  function setError(id, msg) {
    $("err-" + id).textContent = msg || "";
    var f = form.querySelector('[data-field="' + id + '"]');
    if (f) f.classList.toggle("invalid", !!msg);
  }

  function check() {
    var errors = [], clip = picked("kind") === "clip";
    form.querySelectorAll(".error-msg").forEach(function (e) { setError(e.id.slice(4), ""); });
    function need(bad, id, msg) { if (bad) errors.push([id, msg]); }
    need(!val("show_name"), "show_name", "Enter the name to show.");
    need(!val("club"), "club", "Enter the club or team.");
    need(!val("position"), "position", "Enter a position.");
    need(!val("age_group"), "age_group", "Choose an age group.");
    need(val("tag") && !/^@?[A-Za-z0-9._]{1,30}$/.test(val("tag")), "tag", "Enter just the handle, like @scoutscopefc.");
    if (clip) {
      need(!$("clip").files.length && !val("clip_link"), "clip", "Choose a video or paste a link below.");
      need(val("clip_link") && !/^https:\/\/\S+\.\S+/i.test(val("clip_link")), "clip_link", "Paste the full link, starting with https://");
    } else {
      need(QUESTIONS.filter(val).length < 3, "interview", "Answer at least three questions.");
      need(!$("photo").files.length, "photo", "Choose a photo.");
    }
    need(!val("your_name"), "your_name", "Enter your full name.");
    need(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(val("your_email")), "your_email", "Enter an email we can reach you at.");
    need(!$("ok_post").checked, "ok_post", "We need this to post anything.");
    need(!$("ok_rights").checked, "ok_rights", "Please confirm this too.");
    errors.forEach(function (e) { setError(e[0], e[1]); });
    if (errors.length) $("err-" + errors[0][0]).scrollIntoView({ block: "center" });
    return !errors.length;
  }

  form.addEventListener("change", function (e) {
    if (e.target.name === "kind" || e.target.name === "who") render();
    if (e.target.type === "file") {
      var out = $(e.target.id + "-name"), f = e.target.files[0];
      out.hidden = !f;
      out.textContent = f ? f.name : "";
    }
  });
  // Clear a field's error as soon as it is changed.
  ["input", "change"].forEach(function (type) {
    form.addEventListener(type, function (e) {
      var f = e.target.closest("[data-field]");
      if (f && $("err-" + f.getAttribute("data-field"))) setError(f.getAttribute("data-field"), "");
    });
  });
  form.querySelectorAll("[data-pick]").forEach(function (b) {
    b.addEventListener("click", function () { $(b.getAttribute("data-pick")).click(); });
  });
  $("ask-copy").addEventListener("click", function () {
    var b = this;
    navigator.clipboard.writeText($("ask-text").textContent).then(function () { b.textContent = "Copied"; },
      function () { b.textContent = "Press and hold the message to copy it"; });
  });
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if ($("rest").hidden || !check()) return;
    form.hidden = true;
    $("done").hidden = false;
    $("done").focus();
  });
  render();
})();
