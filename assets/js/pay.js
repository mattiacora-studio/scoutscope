/*
  Payment step. Builds the Stripe Payment Link URL with the order id (client_reference_id),
  so every payment in the Stripe Dashboard can be matched to its order in Supabase.
  The order id is also the link you can DM to someone who did not finish paying:
    https://YOUR-SITE/pay?ref=THE-ORDER-ID
*/
(function () {
  "use strict";

  var C = window.SCOUTSCOPE || {};
  var S = window.SCOUTSCOPE_STATE || {};

  var UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  var ready = document.getElementById("pay-ready");
  var missing = document.getElementById("pay-missing");
  var setup = document.getElementById("pay-setup");
  var payBtn = document.getElementById("pay-btn");

  var ref = "";
  try {
    ref = new URLSearchParams(window.location.search).get("ref") || "";
  } catch (e) {
    ref = "";
  }

  if (!UUID_RE.test(ref)) {
    missing.hidden = false;
    var head = document.querySelector(".page-head");
    if (head) {
      var eb = head.querySelector(".eyebrow");
      var h1 = head.querySelector("h1");
      if (eb) eb.textContent = "Payment";
      if (h1) h1.textContent = "Order not found";
    }
    return;
  }

  if (!S.stripeReady) {
    setup.hidden = false;
    return;
  }

  // Details from the order form, if this is the same browser session.
  var saved = null;
  try {
    var raw = window.sessionStorage.getItem("scoutscope_order");
    if (raw) {
      var parsed = JSON.parse(raw);
      if (parsed && parsed.id === ref) saved = parsed;
    }
  } catch (e) {
    saved = null;
  }

  var url;
  try {
    url = new URL(C.stripePaymentLink);
  } catch (e) {
    setup.hidden = false;
    return;
  }
  url.searchParams.set("client_reference_id", ref);

  if (saved) {
    document.getElementById("saved-badge").hidden = false;
    document.getElementById("recap-edit").hidden = false;
    if (saved.player) {
      document.getElementById("recap-player").textContent = saved.player;
      document.getElementById("recap-player-row").hidden = false;
    }
    if (saved.email && EMAIL_RE.test(saved.email)) {
      document.getElementById("recap-email").textContent = saved.email;
      document.getElementById("recap-email-row").hidden = false;
      url.searchParams.set("prefilled_email", saved.email);
    }
  }

  payBtn.setAttribute("href", url.toString());
  ready.hidden = false;
})();
