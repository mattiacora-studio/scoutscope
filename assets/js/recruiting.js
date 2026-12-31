/* Recruiting guide: grade and level picker, email builder, question form.
   Dates follow NCAA Division I and II soccer rules and FIFA Article 19, checked December 31, 2026. Recheck every summer. */
(function () {
  "use strict";
  var C = window.SCOUTSCOPE || {};
  var API = "https://scoutscope-order-alert.mattiacora.workers.dev/question";
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function read(k) { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } }
  function write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

  // ---------- Dates ----------
  var DAY = 864e5;
  function today() { var d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function dates(grade) {
    var t = today();
    var end = t.getFullYear() + (t.getMonth() >= 7 ? 1 : 0); // a school year ends in summer; it rolls over August 1
    var grad = end + 12 - grade;
    return { grad: grad, jun: new Date(grad - 2, 5, 15), aug: new Date(grad - 2, 7, 1), start: new Date(grad - 4, 7, 1), stop: new Date(grad, 7, 1) };
  }
  function long(d) { return d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }); }
  function days(d) { return Math.round((d - today()) / DAY); }

  function rightNow(level, d) {
    var before = today() < d.jun, mid = !before && today() < d.aug;
    if (level === "d1") {
      if (before) return { h: "Division I coaches can\u2019t write back yet", p: ["They can\u2019t call, text or email you until June 15 after your sophomore year. No reply before then does not mean no.", "You can still write to them, so they know your name when the date comes."], next: [d.jun, "until Division I coaches can contact you"] };
      if (mid) return { h: "Division I coaches can contact you now", p: ["They can call, text and email you. Visits and meeting in person off campus open on August 1."], next: [d.aug, "until visits and in-person meetings open"] };
      return { h: "Everything is open. Don\u2019t wait to be found.", p: ["Division I coaches can call, text and email you, meet you in person and invite you to visit. Write first, and follow up."] };
    }
    if (level === "d2") {
      if (before) return { h: "Division II coaches can write to you today", p: ["They can call, text and email at any time. Meeting off campus and official visits, which the school pays for, open after June 15 before your junior year."], next: [d.jun, "until official visits open"] };
      return { h: "Everything is open. Write first.", p: ["Division II coaches can call, text and email you, meet you off campus and host you on an official visit."] };
    }
    if (level === "d3") return { h: "Write first. Then ask what they can do.", p: ["Division III has its own contact rules. Ask each coach what they are allowed to do with a player in your grade.", "These schools don\u2019t give athletic scholarships, so ask early about academic and need-based aid."] };
    if (level === "naia") return { h: "NAIA coaches can talk to you now", p: ["The NAIA has few limits on contact, so an email can turn into a call quickly. Write to the coach and say when you play next."] };
    if (level === "overseas") return {
      h: +picked("rg-grade") === 12 ? "Moves abroad open up when you turn 18" : "Most players can\u2019t move abroad until 18",
      p: ["FIFA stops clubs from signing players from another country before 18. There are a few exceptions, like your parents moving there for a reason that isn\u2019t soccer.", "You can go on trial with a club from the season you turn 16, if your parents agree in writing. Two trials a year is the limit until you turn 18."]
    };
    if (before) return { h: "Start with coaches who can answer", p: ["Division II and NAIA coaches can already write to you. Division I coaches have to wait until June 15 after your sophomore year.", "Not sure of your level? Write to a mix of schools and see who answers."], next: [d.jun, "until Division I coaches can contact you"] };
    return { h: "Every level can contact you now", p: ["Write to a mix of schools. Who answers, and how fast, tells you a lot about your level."] };
  }

  // Each step: id, title, detail, levels it is for (empty = all), link
  var N = ["d1", "d2", "any"];
  var STEPS = {
    8: [
      ["8play", "Put your time into getting better", "It matters more than any email this year."],
      ["8class", "Ask your school which 9th grade classes are NCAA core courses", "Division I needs 16 of them by graduation.", N],
      ["8film", "Start saving full game recordings", "You will want them later."],
      ["8watch", "Go and watch a college game near you", "Watch the player in your position for the whole game."]
    ],
    9: [
      ["9class", "Check that your classes count as NCAA core courses", "Your school counselor can tell you.", N],
      ["9grade", "Keep your grades up", "They decide which schools can take you, and how much aid you get.", ["d3", "naia"]],
      ["9film", "Keep every full game in one folder", "Write down the date, your team and your shirt number."],
      ["9list", "Make a first list of 20 schools", "Mix the levels, the sizes and the distance from home."],
      ["9form", "Fill in the recruit questionnaire on each team\u2019s website", "It puts your name in their system."]
    ],
    10: [
      ["10tape", "Make your highlight video", "1:30 to 5 minutes, best plays first.", null, ["soccer-highlight-video-guide", "See how to make one"]],
      ["10mail", "Email the coaches at your top schools", "Two or three true lines about their team beat a long letter.", null, ["#email", "Write the email here"]],
      ["10sched", "Send your schedule before every showcase", "Date, time, field and shirt number."],
      ["10cost", "Cut your list by what you want to study and what it costs", "Do this with your parents.", null, ["#fit", "Questions to ask"]],
      ["10class", "Stay on track with core courses", "Ten must be done before senior year for Division I.", ["d1", "any"]]
    ],
    11: [
      ["11mail", "Email coaches with a fresh video and your next three games", "Write again after a good weekend.", null, ["#email", "Write the email here"]],
      ["11visit", "Visit campuses", "Even a visit you pay for yourself. Ask to watch training."],
      ["11ncaa", "Open your NCAA certification account", "You need one to play in Division I or II.", N, ["https://www.ncaa.org/eligibility-center/register/", "NCAA registration"]],
      ["11class", "Finish ten core courses before senior year starts", "Seven of them in English, math or science. That is the Division I rule.", ["d1", "any"]],
      ["11ask", "Ask every coach where you stand", "\u201cWhere do you see me in your class?\u201d is a fair question."]
    ],
    12: [
      ["12tape", "Update your video with this season\u2019s clips", "Coaches with a late spot need to see you now.", null, ["soccer-highlight-video-guide", "What to show"]],
      ["12ask", "Ask coaches directly if they still have a place", "Ask when they need your answer too."],
      ["12wide", "Widen your list", "Add other divisions, NAIA schools and junior colleges."],
      ["12apply", "Send college and financial aid applications on time", "A coach can\u2019t fix a missed deadline."],
      ["12class", "Finish your 16 core courses with at least a 2.3 GPA in them", "That is the Division I minimum. Many schools ask for more.", ["d1", "any"]]
    ]
  };
  // Overseas has its own lists.
  var ASKME = ["os-ask", "Ask me what it\u2019s really like", "I played U19 soccer in Madrid and for Werder Bremen\u2019s third team in Germany.", null, ["#ask", "Send me a question"]];
  var PASS = ["os-pass", "Check if your family can get you a second passport", "A parent or grandparent born abroad may help. Ask the club what it changes for you."];
  var COLLEGE = ["os-class", "Keep your grades and core courses on track", "It keeps college open if you change your mind."];
  var OVERSEAS = {
    8: [["os-8play", "Play at the highest level you can near home", "Good weekly games matter most at your age."], ["os-8lang", "Start learning the language", "Spanish or German, for example. Coaches won\u2019t always switch to English."], PASS, COLLEGE, ASKME],
    9: [["os-9lang", "Work on the language every week", "It helps you settle in and follow the coach."], ["os-9film", "Keep every full game in one folder", "Clubs will want to see whole games too."], PASS, COLLEGE, ASKME],
    10: [["os-10tape", "Make your highlight video", "1:30 to 5 minutes, best plays first.", null, ["soccer-highlight-video-guide", "See how to make one"]], ["os-10where", "Pick two or three countries", "Look at the level, the language and the cost of living there."], PASS, COLLEGE, ASKME],
    11: [["os-11tape", "Update your video and keep two full games ready", "A club may ask for both.", null, ["soccer-highlight-video-guide", "What to show"]], ["os-11agent", "Be careful with anyone who promises you a trial for a fee", "Ask any agent for their FIFA license number, and call the club yourself."], ["os-11trial", "Get any trial in writing with your parents", "Dates, where you sleep, who looks after you and who pays."], COLLEGE, ASKME],
    12: [["os-12visa", "Ask the club about your visa before you book anything", "Without the right one you may not be allowed to play."], ["os-12agent", "Be careful with anyone who promises you a trial for a fee", "Ask any agent for their FIFA license number, and call the club yourself."], ["os-12clock", "Know your college clock before you go", "For Division I and II, your five years start by the school year after you turn 19, even if you are not in college yet.", null, ["https://www.ncaa.org/eligibility-center/division-i-and-division-ii-age-based-eligibility-rules/", "NCAA age rules"]], ["os-12sign", "Talk to the NCAA before you sign or take money", "It can affect whether you can play in college later."], ASKME]
  };
  var ORD = { 8: "8th", 9: "9th", 10: "10th", 11: "11th", 12: "12th" };
  var done = read("ss_guide_done");

  function picked(name) { var r = document.querySelector('input[name="' + name + '"]:checked'); return r && r.value; }

  function track(level, d) {
    var box = $("rg-track");
    box.textContent = "";
    box.hidden = level === "d3" || level === "naia" || level === "overseas";
    if (box.hidden) return;
    var grade = +picked("rg-grade");
    var span = d.stop - d.start;
    function x(t) { return Math.max(0, Math.min(100, (t - d.start) / span * 100)); }
    var y = el("div", "rg-years");
    [9, 10, 11, 12].forEach(function (g) { y.appendChild(el("div", g === grade ? "is-you" : "", ORD[g])); });
    function pin(cls, at, title, text) {
      var p = el("div", "rg-pin " + cls);
      p.style.setProperty("--x", x(at));
      if (title) { var s = el("span"); s.appendChild(el("b", "", title)); s.appendChild(document.createTextNode(text)); p.appendChild(s); }
      y.appendChild(p);
    }
    pin("up", d.jun, "June 15, " + d.jun.getFullYear(), level === "d2" ? "Official visits open" : "Coaches can write to you");
    if (level !== "d2") pin("down", d.aug, "August 1, " + d.aug.getFullYear(), "Visits and meetings open");
    if (today() >= d.start) pin("you", today());
    box.appendChild(y);
  }

  function draw() {
    var grade = +picked("rg-grade"), level = picked("rg-level"), d = dates(grade), now = rightNow(level, d);
    $("rg-h").textContent = now.h;
    var text = $("rg-text");
    text.textContent = "";
    now.p.forEach(function (p) { text.appendChild(el("p", "", p)); });
    var c = $("rg-count");
    c.hidden = !now.next;
    if (now.next) { $("rg-days").textContent = days(now.next[0]); $("rg-until").textContent = (days(now.next[0]) === 1 ? "day " : "days ") + now.next[1] + " (" + long(now.next[0]) + ")"; }
    $("rg-class").textContent = "Your list for " + ORD[grade] + " grade";
    var list = $("rg-list");
    list.textContent = "";
    (level === "overseas" ? OVERSEAS : STEPS)[grade].forEach(function (s) {
      if (s[3] && s[3].indexOf(level) < 0) return;
      var li = el("li"), lab = el("label", "check"), box = el("input"), t = el("span");
      box.type = "checkbox"; box.id = "rg-" + s[0]; box.checked = !!done[s[0]];
      box.addEventListener("change", function () { if (box.checked) done[s[0]] = 1; else delete done[s[0]]; write("ss_guide_done", done); });
      t.appendChild(el("strong", "", s[1]));
      t.appendChild(document.createTextNode(s[2] + " "));
      if (s[4]) { var a = el("a", "", s[4][1]); a.href = s[4][0]; if (/^http/.test(s[4][0])) { a.target = "_blank"; a.rel = "noopener"; } t.appendChild(a); }
      lab.appendChild(box); lab.appendChild(t); li.appendChild(lab); list.appendChild(li);
    });
    track(level, d);
    if (!$("ask-grade").dataset.touched) $("ask-grade").value = String(grade);
    if (!$("mail-grad").dataset.touched) { $("mail-grad").value = d.grad; letter(); }
    write("ss_guide", { grade: grade, level: level });
  }

  // ---------- Email builder (stays in the browser) ----------
  var mail = $("mail-form");
  function m(n) { return mail.elements[n].value.trim(); }
  function parts() { // strings are fixed text; arrays are [value, placeholder]
    var pos = [m("pos").toLowerCase(), "position"], grad = [m("grad"), "graduation year"], name = [m("name"), "your name"], club = [m("club"), "your team"];
    return {
      subject: [name, ", ", grad, " ", pos, ", ", club],
      body: ["Hi Coach ", [m("coach"), "last name"], ",\n\nMy name is ", name, ". I play ", pos, " for ", club, " and I graduate in ", grad, ".\n\nI\u2019m writing because ", [m("why").replace(/[.\s]+$/, ""), "one true thing you like about the team"], ".\n\nOutside of soccer, I\u2019m interested in ", [m("school"), "the school"], " because ", [m("beyond").replace(/[.\s]+$/, ""), "a program or something special about the school"], ".\n\nHere is my video: ", [m("video"), "link to your video"], "\n\nMy next game: ", [m("game"), "date, time, field and shirt number"], "\n\nWhat do you look for in a ", pos, " at ", [m("school"), "the school"], "?\n\nThank you,\n", name]
    };
  }
  function plain(a) { return a.map(function (x) { return typeof x === "string" ? x : x[0] || "[" + x[1] + "]"; }).join(""); }
  function letter() {
    var p = parts();
    [["rg-subj", p.subject], ["rg-body", p.body]].forEach(function (r) {
      var box = $(r[0]);
      box.textContent = "";
      r[1].forEach(function (x) { box.appendChild(typeof x === "string" ? document.createTextNode(x) : x[0] ? document.createTextNode(x[0]) : el("mark", "", x[1])); });
    });
    $("rg-open").href = "mailto:?subject=" + encodeURIComponent(plain(p.subject)) + "&body=" + encodeURIComponent(plain(p.body));
  }
  mail.addEventListener("submit", function (e) { e.preventDefault(); });
  mail.addEventListener("input", function (e) { if (e.target.id === "mail-grad") e.target.dataset.touched = "1"; letter(); });
  $("rg-copy").addEventListener("click", function () {
    var p = parts(), b = this, text = "Subject: " + plain(p.subject) + "\n\n" + plain(p.body);
    function say(t) { b.textContent = t; setTimeout(function () { b.textContent = "Copy email"; }, 1800); }
    function old() {
      var t = el("textarea"); t.value = text; t.style.position = "fixed"; t.style.opacity = "0";
      document.body.appendChild(t); t.select();
      var ok = false; try { ok = document.execCommand("copy"); } catch (e) {}
      t.remove(); say(ok ? "Copied" : "Select and copy it");
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { say("Copied"); }, old); else old();
  });

  // ---------- Question form ----------
  var form = $("ask-form"), alertBox = $("ask-alert"), send = $("ask-send"), thanks = $("ask-done");
  function val(n) { return form.elements[n].value.trim(); }
  var rules = {
    contact_name: function (v) { return v ? "" : "Add your name."; },
    contact_email: function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? "" : "Add an email I can reply to, like name@example.com."; },
    question: function (v) { return v ? "" : "Write your question."; },
    video_link: function (v) { return !v || /^https:\/\/\S+\.\S+/i.test(v) ? "" : "Links start with https://. You can also leave this empty."; },
    consent: function () { return form.elements.consent.checked ? "" : "Please tick this box so I can reply."; }
  };
  function check(n) {
    var msg = rules[n](n === "consent" ? "" : val(n));
    form.querySelector('[data-field="' + n + '"]').classList.toggle("invalid", !!msg);
    $("ask-err-" + n).textContent = msg;
    form.elements[n].setAttribute("aria-invalid", msg ? "true" : "false");
    return !msg;
  }
  Object.keys(rules).forEach(function (n) {
    form.elements[n].addEventListener(n === "consent" ? "change" : "input", function () { if (this.getAttribute("aria-invalid") === "true") check(n); });
  });
  $("ask-grade").addEventListener("change", function () { this.dataset.touched = "1"; });
  function post(row) {
    var ctrl = typeof AbortController === "function" ? new AbortController() : null;
    var timer = ctrl && setTimeout(function () { ctrl.abort(); }, 30000);
    return fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(row), signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) { clearTimeout(timer); if (!r.ok) throw new Error(String(r.status)); });
  }
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (send.disabled) return;
    alertBox.hidden = true;
    var bad = Object.keys(rules).filter(function (n) { return !check(n); });
    if (bad.length) { form.elements[bad[0]].focus(); return; }
    if (val("website")) return; // filled in by a bot
    var email = val("contact_email");
    send.disabled = true;
    send.textContent = "Sending";
    post({
      contact_name: val("contact_name"), contact_email: email, grade: val("grade"), position: val("position"),
      level: picked("rg-level"), question: val("question"), video_link: val("video_link") || null, consent: true
    }).then(function () {
      $("ask-done-email").textContent = email;
      form.hidden = true;
      thanks.hidden = false;
      thanks.focus();
    }).catch(function () {
      send.disabled = false;
      send.textContent = "Send my question";
      alertBox.textContent = "That didn\u2019t send. Check your connection and try again, or email " + (C.contactEmail || "us") + ".";
      alertBox.hidden = false;
    });
  });

  // ---------- Start ----------
  var saved = read("ss_guide");
  [["rg-grade", saved.grade], ["rg-level", saved.level]].forEach(function (r) {
    var i = r[1] && document.querySelector('input[name="' + r[0] + '"][value="' + String(r[1]).replace(/[^a-z0-9]/g, "") + '"]');
    if (i) i.checked = true;
  });
  document.querySelectorAll(".rg-pick input").forEach(function (i) { i.addEventListener("change", draw); });
  draw();
  letter();
})();
