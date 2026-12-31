/* Share button on a player's own page: the phone's share menu, or copy the link. */
(function () {
  "use strict";
  var btn = document.getElementById("share-btn");
  var msg = document.getElementById("share-msg");
  if (!btn || !msg) return;
  var url = document.querySelector('link[rel="canonical"]').href;
  function copy() {
    var fail = function () { msg.textContent = "Copy this link: " + url; };
    if (!navigator.clipboard) return fail();
    navigator.clipboard.writeText(url).then(function () { msg.textContent = "Link copied."; }, fail);
  }
  btn.addEventListener("click", function () {
    if (!navigator.share) return copy();
    navigator.share({ title: document.title, url: url }).catch(function (e) { if (!e || e.name !== "AbortError") copy(); });
  });
})();
