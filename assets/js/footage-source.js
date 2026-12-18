/* Scoutscope order form: "Where is your game?" picker. Shows how to send footage from the chosen place. Not saved with the order. */
(function () {
  var radios = document.querySelectorAll('input[name="footage_source"]');
  if (!radios.length) return;
  function show(value) {
    document.querySelectorAll(".source-tip").forEach(function (tip) {
      tip.hidden = tip.id !== "tip-" + value;
    });
  }
  radios.forEach(function (r) {
    r.addEventListener("change", function () { if (r.checked) show(r.value); });
  });
})();
