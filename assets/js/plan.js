/*
  Training package version of the order form and thank-you page. The $99 video pages are unchanged without ?plan=training.
    start?plan=training            player form, then the $499 checkout ($599 from February 1, 2027). This is the link to send families.
    start?plan=training&paid=CODE  same form for someone who already paid, no checkout after it. CODE comes from their payment.
    thanks?plan=training           where Stripe sends them after paying. &form=1 means we already have the form.
*/
(function () {
  "use strict";
  var q = new URLSearchParams(window.location.search);
  if (q.get("plan") !== "training") return;
  var C = window.SCOUTSCOPE || {};
  var code = String(q.get("paid") || "").replace(/[^A-Za-z0-9]/g, "").slice(-24);
  var paid = q.has("paid");
  var launch = Date.now() < Date.parse(C.trainingLaunchEnds);
  var amount = launch ? "$499" : "$599";
  window.ssPlan = {
    paid: paid,
    // First words of game_details, so the order email and the database show which package it is.
    marker: "[Package: training plan" + (paid ? ", paid" + (code ? " " + code : "") : "") + "] ",
    payLink: (!launch && C.trainingPaymentLinkRegular) || C.trainingPaymentLink
  };

  function text(sel, t) { var el = document.querySelector(sel); if (el) el.textContent = t; }
  function all(sel, fn) { Array.prototype.forEach.call(document.querySelectorAll(sel), fn); }

  if (document.getElementById("order-form")) {
    document.title = "Training package | Scoutscope";
    all("[data-promo]", function (el) { el.hidden = true; });
    text(".page-head .lede", paid ? "You have already paid. We need this to start on the video, game review and plan." : "You will pay on the next page. Nothing is charged until then.");
    if (paid) text(".page-head .eyebrow", "Next step");
    text(".summary-top span", "Training package");
    text(".summary-top strong", paid ? "Paid" : amount);
    var price = document.querySelector(".summary-top strong");
    if (price && !paid && launch) price.insertAdjacentHTML("beforebegin", '<s class="was"><span class="visually-hidden">Planned regular price </span>$599</s>');
    text(".summary-line", (paid || !launch ? "" : "Launch price until January 31. ") + "Highlight video, game review and a custom 10-week plan.");
    var items = ["Highlight video, edited by hand", "Video call to review your game", "Written strengths and areas to improve", "Custom 10-week training plan", "A check-in every week"];
    all(".order-aside .summary li", function (li, i) { if (items[i]) li.querySelector("span").textContent = items[i]; else li.remove(); });
    var consent = document.querySelector('label.check #consent_guardian + span');
    if (consent) consent.firstChild.textContent = consent.firstChild.textContent.replace("to make this video", "for the video, game review and training plan");
    text(".submit-note", paid ? "Nothing more to pay." : "You will pay " + (launch ? "the $499 launch price" : "$599") + " on the next page." + (launch ? " It goes to $599 on February 1." : "") + " Nothing is charged yet.");
    if (paid) document.getElementById("submit-btn").firstChild.textContent = " Send ";
  }

  var list = document.getElementById("thanks-steps");
  if (list) {
    var done = q.get("form") === "1";
    try { if (JSON.parse(window.sessionStorage.getItem("scoutscope_order") || "{}").plan === "training") done = true; } catch (e) {}
    var session = String(q.get("s") || "").replace(/[^A-Za-z0-9]/g, "").slice(-24);
    text(".page-head .lede", done ? "Thank you. We have everything we need, so pick a time for your video call." : "Thank you. Two quick steps and we can get started.");
    var steps = [];
    if (!done) steps.push(["Tell us about your player", "We need the player details and game footage before we can start.", "Fill in the player form", "start?plan=training&paid=" + session]);
    steps.push(["Pick a time for your video call", "We go over strengths, what to work on and any recruiting questions.", "Book your call", C.bookingLink]);
    steps.push(["We watch your footage", "If we cannot open a link or find your player, we will email you."]);
    steps.push(["You get your 10-week plan", "We build it after the call, around your schedule."]);
    list.textContent = "";
    steps.forEach(function (s) {
      var li = document.createElement("li"), box = document.createElement("div"), h = document.createElement("strong"), p = document.createElement("span");
      h.textContent = s[0]; p.textContent = s[1];
      box.appendChild(h); box.appendChild(p);
      if (s[2]) {
        var a = document.createElement("a");
        a.className = "btn"; a.textContent = s[2]; a.href = s[3]; a.style.marginTop = "12px"; a.style.justifySelf = "start";
        if (s[3] === C.bookingLink) { a.target = "_blank"; a.rel = "noopener"; }
        box.appendChild(a);
      }
      li.appendChild(box); list.appendChild(li);
    });
  }
})();
