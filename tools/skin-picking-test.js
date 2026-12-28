// The skin picking test: ten questions, then the person's own loop, drawn, and where to interrupt it.
// Answers go to PostHog, with no name, email or cookies, only while window.gsKeep is true. The page's
// head sets it (`test: yes` in the content header): true, or null in Europe until someone says yes.
// Without it only web_test_start and web_test_done go out, and neither holds an answer.
(function () {
  var $ = function (id) { return document.getElementById(id); };
  if (!$("pt") || !window.GSStar) return;
  var UP = $("pt-form").getAttribute("data-up") || "";
  var reduced = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  function track(n, p) { if (window.posthog && posthog.capture) posthog.capture(n, p || {}); }
  function keeping() { return window.gsKeep === true; }
  function step(n, p) { if (keeping()) track("web_test_" + n, p); }

  // ---------- The questions ----------
  // o: [id, label, colour?]. max: how many can be chosen. alone: ids that clear the others.
  // The order inside a question is the order the options read in the result.
  var Q = [
    // Things people do, not "where do you pick?": many who do this have never called it picking.
    { id: "body", q: "Do your fingers do any of this?", hint: "Choose as many as you like", mood: "calm", max: 9, o: [
      ["lips", "Peel my lips", "#D2789B"], ["hands", "Pick around my nails", "#4F9E85"], ["face", "Squeeze pimples", "#B25151"], ["scabs", "Open scabs", "#C68A4E"],
      ["scalp", "Pick at my scalp", "#BFA23F"], ["arms", "Feel for bumps", "#4E79A8"], ["other", "Something else", "#8E4B55"]] },
    { id: "when", q: "When does it happen most?", hint: "Up to two", mood: "calm", max: 2, alone: ["any"], o: [
      ["morning", "In the morning"], ["day", "During the day"], ["evening", "In the evening"], ["late", "Late at night"], ["any", "No particular time"]] },
    { id: "place", q: "Where are you when it starts?", hint: "Up to two", mood: "neutral", max: 2, alone: ["any"], o: [
      ["mirror", "At a mirror"], ["bed", "In bed"], ["desk", "At a desk"], ["phone", "On my phone"], ["tv", "Watching something"],
      ["car", "In the car or on a bus"], ["people", "With other people"], ["any", "Anywhere"]] },
    { id: "aware", q: "Do you know when you're starting?", hint: "", mood: "neutral", list: true, o: [
      ["1", "I usually find out afterwards"], ["2", "I catch it partway"], ["3", "It goes both ways"], ["4", "I know I'm doing it"], ["5", "I set out to do it"]] },
    { id: "before", q: "What's going on just before?", hint: "Up to two", mood: "anxious", max: 2, alone: ["none"], o: [
      ["stress", "Stressed or anxious"], ["upset", "Upset or angry"], ["bored", "Bored"], ["tired", "Tired"], ["focus", "Concentrating"], ["none", "Nothing I can name"]] },
    { id: "finds", q: "What do your fingers go for?", hint: "Up to two", mood: "worried", max: 2, alone: ["any"], o: [
      ["bump", "A bump"], ["scab", "A scab"], ["dry", "Dry or rough skin"], ["seen", "A spot I've seen"], ["any", "Whatever is there"]] },
    { id: "gets", q: "What does it give you, right then?", hint: "Up to two", mood: "soft", max: 2, alone: ["none"], o: [
      ["relief", "Relief"], ["smooth", "It feels smooth"], ["looks", "It looks fixed"], ["todo", "Something to do"], ["off", "I switch off"], ["good", "It's satisfying"], ["none", "Nothing I can name"]] },
    { id: "long", q: "How long does it go on?", hint: "", mood: "sleepy", list: true, o: [
      ["sec", "A few seconds, many times a day"], ["min", "A few minutes"], ["half", "Ten minutes to half an hour"], ["more", "Longer than that"], ["lost", "I lose track"]] },
    { id: "helps", q: "What has helped, even a little?", hint: "Choose as many as you like", mood: "happy", max: 9, alone: ["none"], o: [
      ["hold", "Something to hold"], ["gloves", "Gloves or covered fingers"], ["cover", "Covering the spot"], ["nails", "Short nails"], ["leave", "Leaving the mirror"],
      ["cream", "Hand cream or lip balm"], ["someone", "Someone being there"], ["none", "Nothing yet"]] },
    { id: "now", q: "Is any of this true at the moment?", hint: "Choose any that fit", mood: "concerned", max: 9, alone: ["none"], list: true, o: [
      ["hot", "A spot is painful, hot and swollen"], ["heal", "I have cuts that aren't healing"], ["time", "It takes up a lot of my time"], ["hide", "I hide my skin or cancel plans"], ["upset", "It upsets me a lot"], ["none", "None of these"]] }
  ];
  var A = {}, at = 0, busy = null;
  Q.forEach(function (q) { A[q.id] = []; });
  function has(q, v) { return A[q].indexOf(v) >= 0; }
  function any(q, vs) { return vs.some(function (v) { return has(q, v); }); }

  // ---------- One question at a time ----------
  var dots = $("pt-dots");
  Q.forEach(function () { dots.appendChild(document.createElement("i")); });
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }

  // ---------- What is kept ----------
  var sent = {}, shown = {}, begun = false;
  function begin() {
    if (begun) return;
    begun = true; track("web_test_start", { answers_kept: keeping() }); reached();
  }
  function reached() { if (begun && !shown[at]) { shown[at] = true; step("question", { question: Q[at].id, number: at + 1 }); } }
  function tell(k) { // one question's answer, once, and again if it changes
    var q = Q[k], v = A[q.id], s = v.join();
    if (!keeping() || s === (sent[q.id] || "")) return;
    sent[q.id] = s; step("answer", { question: q.id, number: k + 1, answers: v.slice() });
  }
  function everything() {
    var p = { answers_kept: keeping() };
    if (keeping()) Q.forEach(function (q) { p["a_" + q.id] = A[q.id].slice(); });
    return p;
  }
  function keep(yes) {
    window.gsKeep = yes;
    if (window.posthog && posthog.set_config) posthog.set_config({ autocapture: yes, enable_heatmaps: yes });
    if (yes) { step("keep", { choice: "yes" }); Q.forEach(function (q, k) { tell(k); }); }
    line(true);
  }
  function line(chosen) {
    var p = $("pt-keep"), b;
    function button(t, yes) { b = el("button", "ph-no-capture", t); b.type = "button"; b.onclick = function () { keep(yes); }; return b; }
    p.innerHTML = "";
    if (window.gsKeep === null) {
      p.appendChild(el("span", "", "Can we keep your answers, to see how people pick and make Gentleskin better? No name, email or cookies."));
      var two = el("span", "pt-two"); two.appendChild(button("Yes, keep them", true)); two.appendChild(button("No, don\u2019t", false)); p.appendChild(two);
    } else if (keeping()) {
      p.appendChild(el("span", "", "We keep your answers to see how people pick and make Gentleskin better. No name, email or cookies. "));
      p.appendChild(button("Don\u2019t keep my answers", false));
    } else p.appendChild(el("span", "", Object.keys(sent).length ? "Okay. We won\u2019t keep any more of your answers." : "Okay. We won\u2019t keep your answers."));
    if (chosen) { p.tabIndex = -1; p.focus({ preventScroll: true }); }
  }
  addEventListener("pagehide", function () { if (begun && !$("pt").hidden) tell(at); });

  function ask(focus) {
    var q = Q[at], box = $("pt-q"), single = !q.max;
    var set = el("fieldset"), leg = el("legend", "", q.q), opts = el("div", "pt-opts" + (q.list ? " list" : ""));
    leg.tabIndex = -1; set.appendChild(leg); set.appendChild(el("p", "pt-hint", q.hint)); set.appendChild(opts);
    leg.appendChild(el("span", "sr-only", " Question " + (at + 1) + " of " + Q.length));
    q.o.forEach(function (o) {
      var l = el("label"), i = el("input"), s = el("span", "", o[1]);
      i.type = single ? "radio" : "checkbox"; i.name = q.id; i.value = o[0]; i.checked = has(q.id, o[0]);
      if (o[2]) { l.setAttribute("data-c", ""); l.style.setProperty("--c", o[2]); }
      l.appendChild(i); l.appendChild(s); opts.appendChild(l);
    });
    opts.addEventListener("change", function (ev) { pick(q, ev.target); });
    // A tap on a single answer moves on by itself; the arrow keys only move the choice.
    if (single) opts.addEventListener("click", function (ev) {
      if (ev.target.tagName !== "INPUT" || !ev.detail) return;
      clearTimeout(busy); var here = at;
      busy = setTimeout(function () { if (at === here && A[q.id].length) next(); }, 260);
    });
    box.innerHTML = ""; box.appendChild(set);
    Array.prototype.forEach.call(dots.children, function (d, k) { d.className = k <= at ? "on" : ""; });
    $("pt-lede").hidden = at > 0;   // past the first question the room is for the answers
    $("pt-back").style.visibility = at ? "visible" : "hidden";
    nextLabel(); star.mood(q.mood); reached();
    if (focus) {
      leg.focus({ preventScroll: true });
      var y = $("pt-form").getBoundingClientRect().top;
      if (y < 44 || y > innerHeight * 0.5) scrollTo({ top: Math.max(0, scrollY + y - 60), behavior: reduced ? "auto" : "smooth" });
    }
  }
  function nextLabel() {
    var b = $("pt-next"), some = A[Q[at].id].length > 0, end = at === Q.length - 1;
    b.textContent = end ? "See my pattern" : some ? "Next" : "Skip"; b.classList.toggle("skip", !some && !end);
  }
  function pick(q, input) {
    begin();
    var v = input.value, list = A[q.id];
    if (!q.max) list = [v];
    else if (!input.checked) list = list.filter(function (x) { return x !== v; });
    else {
      var alone = q.alone || [];
      list = alone.indexOf(v) >= 0 ? [v] : list.filter(function (x) { return alone.indexOf(x) < 0; }).concat(v);
      if (list.length > q.max) list = list.slice(-q.max);   // a third choice replaces the oldest
    }
    A[q.id] = list;
    Array.prototype.forEach.call($("pt-q").querySelectorAll("input"), function (i) { i.checked = list.indexOf(i.value) >= 0; });
    nextLabel();
  }
  function next() {
    clearTimeout(busy); begin(); tell(at);
    if (!A[Q[at].id].length) step("skip", { question: Q[at].id, number: at + 1 });
    if (at < Q.length - 1) { at++; ask(true); } else result();
  }
  $("pt-form").addEventListener("submit", function (ev) { ev.preventDefault(); next(); });
  $("pt-back").onclick = function () { clearTimeout(busy); if (at) { tell(at); step("back", { question: Q[at].id, number: at + 1 }); at--; ask(true); } };

  // ---------- The star over the card: its face follows the question ----------
  var star = (function () {
    var c = $("pt-star"), x = c.getContext("2d"), dpr = Math.min(3, window.devicePixelRatio || 1), m = "calm", p = "calm", t0 = 0, blinkAt = 2500;
    c.width = c.height = 78 * dpr;
    function draw(now) {
      if ($("pt").hidden) return;
      if (now > blinkAt + 160) blinkAt = now + 1600 + Math.random() * 3600;
      x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, 78, 78);
      GSStar.draw(x, 39, 39 + (reduced ? 0 : Math.sin(now / 750) * 1.2), 72, { mood: m, prev: p, mix: Math.min(1, (now - t0) / 350), blink: now > blinkAt, tremble: reduced ? 0 : now / 1000 });
      requestAnimationFrame(draw);
    }
    return { mood: function (n) { if (n !== m) { p = m; m = n; t0 = performance.now(); } }, run: function () { requestAnimationFrame(draw); } };
  })();

  // ---------- Reading the answers ----------
  // In the picture (short) and inside a sentence.
  var T = {
    when: { morning: ["mornings", "in the morning"], day: ["daytime", "during the day"], evening: ["evenings", "in the evening"], late: ["late at night", "late at night"] },
    place: { mirror: ["at a mirror", "at a mirror"], bed: ["in bed", "in bed"], desk: ["at a desk", "at your desk"], phone: ["on my phone", "on your phone"], tv: ["watching something", "while you watch something"], car: ["on the way somewhere", "on the way somewhere"], people: ["with other people", "with other people"] },
    before: { stress: ["stressed", "stressed"], upset: ["upset", "upset"], bored: ["bored", "bored"], tired: ["tired", "tired"], focus: ["concentrating", "concentrating"] },
    finds: { bump: ["a bump", ""], scab: ["a scab", ""], dry: ["dry or rough skin", ""], seen: ["a spot I've seen", ""], any: ["whatever is there", ""] },
    gets: { relief: ["relief", ""], smooth: ["smooth skin", ""], looks: ["a spot that looks fixed", ""], todo: ["something to do", ""], off: ["to switch off", ""], good: ["satisfaction", ""] }
  };
  function words(q, k) { // in the question's order
    var o = Q.filter(function (x) { return x.id === q; })[0].o;
    return o.map(function (x) { return x[0]; }).filter(function (v) { return has(q, v) && T[q][v]; }).map(function (v) { return T[q][v][k]; });
  }
  function or(l) { return l.join(" or "); }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  function headline() {
    var pl = or(words("place", 1)), wh = or(words("when", 1)), be = or(words("before", 1)), bits = [];
    if (pl) bits.push(pl); if (wh) bits.push(wh);
    var s = bits.join(", ");
    if (be) s += (s ? ", " : "") + "when you're " + be;
    if (!s && !A.aware.length && !A.when.length && !A.place.length && !A.before.length) return "You skipped the questions about when and where, so there isn't much of a pattern to show yet.";
    var one = s ? "Your picking tends to start " + s + "." : "Your picking doesn't keep to one time or place.";
    var two = { 1: "You usually find out afterwards.", 2: "You tend to catch it partway.", 3: "Sometimes you notice and sometimes you don't.", 4: "You know when you're doing it.", 5: "You set out to do it." }[A.aware[0]];
    return one + (two ? " " + two : "");
  }

  function tips() {
    var auto = any("aware", ["1", "2"]), onPurpose = any("aware", ["4", "5"]), mirror = has("place", "mirror"), out = [];
    var timer = '<a href="' + UP + 'urge-timer/">urge timer</a>', g = function (p, t) { return '<a href="' + UP + "guides/" + p + '/">' + t + "</a>"; };
    var spots = or(words("place", 1).filter(function (x) { return x !== "with other people"; })) || or(words("when", 1)) || "where it usually starts";
    function add(score, part, title, text) { out.push({ s: score, p: part, t: title, x: text }); }

    // What already works for them goes first, moved to before the pattern starts.
    var works = { cover: ["Cover the spot first", "You said covering the spot helps. Put the plaster or patch on before the time it usually starts, while you're not thinking about it."],
      hold: ["Leave it where you'll need it", "You said something to hold helps. Keep one " + (any("place", ["bed", "desk", "phone", "tv", "car"]) ? "where you usually pick" : "within reach") + ", so it's there before your hands start looking."],
      gloves: ["Cover your fingers early", "You said gloves or covered fingers help. Put them on before the time it usually starts, not once you've begun."],
      leave: ["Decide when you'll leave the mirror", "You said leaving the mirror helps. Set a timer before you go in, and walk out when it rings."],
      nails: ["Keep the nails short", "You said short nails help. Pick a day of the week for filing them, so they never get long enough to use."],
      cream: ["Move the cream closer", "You said cream or balm helps. Keep it where you usually pick, and use it when the urge comes."],
      someone: ["Tell one person when it happens", "You said having someone there helps. Tell them the time and place it usually starts, and what you'd like them to do. " + g("talking-to-family-about-skin-picking", "What to say") + "."] };
    ["cover", "hold", "gloves", "leave", "cream", "nails", "someone"].some(function (k) {
      if (!has("helps", k) || (k === "leave" && !mirror && A.place.length)) return false;
      add(100, "It already helps", works[k][0], works[k][1]); return true;
    });
    var used = out.length ? out[0].t : "";

    if (mirror) add(any("long", ["half", "more", "lost"]) ? 92 : 80, "Where it starts", "Make the mirror less useful", "Dim the light, and put the magnifying mirror and tweezers away." + (used === works.leave[0] ? "" : " Decide how long you'll be in there before you go in."));
    if (has("place", "bed")) add(74, "Where it starts", "Give your hands a place in bed", "Keep something soft to hold by the pillow, or thin gloves. More on " + g("skin-picking-at-night", "picking at night") + ".");
    if (any("place", ["phone", "tv", "desk", "car"]) && used !== works.hold[0]) add(auto ? 84 : 66, "Where it starts", "Put something to hold there", "A soft ball, a ring or a bit of fabric, left where you usually are. It has to be there before your hands start looking.");
    if (has("before", "stress") || has("before", "upset")) add(onPurpose ? 90 : 72, "How you feel", "Wait one minute first", "When it comes from a feeling, the urge usually has a peak. Give it a minute on the " + timer + ", then decide.");
    else if (onPurpose) add(78, "How you feel", "Put a minute in between", "You know when you're about to start, so there's a moment to use. Try the " + timer + " for one minute, then decide.");
    if (has("before", "bored") && !any("place", ["phone", "tv", "desk", "car"])) add(70, "How you feel", "Plan for the empty minutes", "Boredom leaves your hands free. Choose one thing they can do in those minutes and keep it in your pocket.");
    if (has("before", "tired") || has("when", "late")) add(68, "How you feel", "Do the bathroom earlier", "Wash your face and brush your teeth before you're worn out. If you catch yourself picking late, take it as the sign to go to bed.");
    if (has("before", "focus")) add(auto ? 76 : 60, "How you feel", "Cover the fingers you use", "Put a plaster on the one or two fingers that do the picking while you work. You'll feel it before you feel your skin.");
    if (any("finds", ["bump", "scab", "seen"]) && used !== works.cover[0]) add(75, "What your fingers find", "Cover it before they find it", "Put a pimple patch or a plaster on the spot in the morning. A smooth surface gives your fingers less to go back to.");
    if (has("finds", "dry") && used !== works.cream[0]) add(77, "What your fingers find", "Take away the rough edge", "Moisturise where your fingers go, a few times a day, and keep your nails short. There's less to catch on.");
    if (has("gets", "smooth")) add(58, "What you get", "Find something else that's smooth", "If the smooth feeling is what you're after, keep a worry stone or a piece of satin where you pick.");
    if (any("gets", ["todo", "off", "good"])) add(56, "What you get", "Give your hands another job", "Knitting, clay, a fidget that clicks. It works better when it's something your hands enjoy.");
    if (auto) add(82, "Noticing it", "Write it down, even afterwards", "Each time you find out you've picked, note where you were. In a week or two you'll know which moment to watch. " + g("tracking-skin-picking", "What to write down") + ".");
    add(40, "Noticing it", "Note the next five times", "Where you were, what was going on, what your fingers found. Five is enough to see if this drawing is right.");
    add(30, "What your fingers find", "Keep your nails short", "The NHS suggests short nails, and keeping tweezers and pins out of easy reach.");
    add(20, "How you feel", "Wait one minute first", "When you notice the urge, give it a minute on the " + timer + ", then decide.");

    out.sort(function (a, b) { return b.s - a.s; });
    // three ideas, on three different parts of the pattern
    var parts = {}, titles = {};
    return out.filter(function (t) { if (parts[t.p] || titles[t.t]) return false; parts[t.p] = titles[t.t] = 1; return true; }).slice(0, 3);
  }

  function care() {
    var p = [], find = '<a href="' + UP + 'guides/find-help-for-skin-picking/">How to find help</a>';
    if (has("now", "hot")) p.push("<h3>Get that spot looked at today</h3>", "<p>Skin that is painful, hot and swollen can be infected, and it needs treatment early. Call a doctor or an urgent care line. If you also feel feverish, dizzy or confused, or your heart or breathing is fast, go to emergency care.</p>");
    var more = any("now", ["heal", "time", "hide", "upset"]);
    if (more) {
      var why = [];
      if (has("now", "heal")) why.push("cuts that don't heal within a few days are a reason to see a doctor");
      if (any("now", ["time", "hide", "upset"])) why.push((why.length ? "so is" : "") + (why.length ? " picking that upsets you or gets in the way of your life" : "picking that upsets you or gets in the way of your life is a reason to see a doctor"));
      p.push("<h3>This is worth telling someone</h3>", "<p>The NHS says " + why.join(", and ") + ". There are therapists who treat exactly this. " + find + " has where to look and what to ask.</p>");
    }
    if (has("now", "upset")) p.push('<p>If it ever gets too heavy to carry alone, you can talk to someone now: <a href="https://findahelpline.com/">findahelpline.com</a> lists free helplines by country.</p>');
    $("pr-care").innerHTML = p.join(""); $("pr-care").hidden = !p.length;
  }

  // ---------- The drawing: 1080 x 1350, on the page and as the saved picture ----------
  function picture(c) {
    var x = c.getContext("2d"), W = 1080, H = 1350, SERIF = "Castoro, Georgia, serif", SANS = "'Albert Sans', system-ui, sans-serif";
    c.width = W; c.height = H;
    var g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#FFF9FA"); g.addColorStop(0.75, "#F9E6EA"); g.addColorStop(1, "#F8DDE2");
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.textAlign = "center"; x.textBaseline = "alphabetic";
    x.fillStyle = "#3E2B29"; x.font = "400 74px " + SERIF; x.fillText("My picking pattern", W / 2, 118);

    // where on the body: the app's colours
    var parts = Q[0].o.filter(function (o) { return has("body", o[0]); }), size = 36, rows, short = { lips: "Lips", hands: "Nails", face: "Pimples", scabs: "Scabs", scalp: "Scalp", arms: "Bumps", other: "Something else" };
    do {
      x.font = "500 " + size + "px " + SANS; rows = [[]]; var w = 0;
      parts.forEach(function (o) { var t = short[o[0]] || o[1], n = x.measureText(t).width + 34 + 34; if (w + n > 960 && rows[rows.length - 1].length) { rows.push([]); w = 0; } rows[rows.length - 1].push([t, n, o[2]]); w += n; });
      size -= 2;
    } while (rows.length > 2 && size > 28);
    rows.forEach(function (r, k) {
      var sum = r.reduce(function (a, b) { return a + b[1]; }, 0) - 34, px = W / 2 - sum / 2, y = 182 + k * 50;
      x.textAlign = "left";
      r.forEach(function (o) { x.fillStyle = o[2]; x.beginPath(); x.arc(px + 11, y - 12, 11, 0, 7); x.fill(); x.fillStyle = "#6B5057"; x.fillText(o[0], px + 34, y); px += o[1]; });
    });

    // the loop: four cards, and arrows that stop just short of the next one
    var cx = W / 2, cy = 640, rx = 354, ry = 290;
    var starts = [or(words("place", 0)), or(words("when", 0))].filter(Boolean).join(", ");
    var node = [
      { x: cx, y: rows.length > 1 ? 366 : 350, w: 540, t: "It starts", v: starts || "anywhere, any time" },
      { x: 862, y: cy, w: 350, t: "I'm", v: or(words("before", 0)) || "I can't name it" },
      { x: cx, y: 932, w: 540, t: "My fingers go for", v: or(words("finds", 0)) || "I haven't noticed" },
      { x: 218, y: cy, w: 350, t: "I get", v: or(words("gets", 0)) || "I can't name it" }];
    node[1].t = words("before", 0).length ? "I'm" : "Before"; node[3].t = words("gets", 0).length ? "I get" : "After";
    node.forEach(function (n) {
      n.fs = 44;
      function wrap(max) {
        var out = [], line = ""; x.font = "400 " + n.fs + "px " + SERIF;
        n.v.split(" ").forEach(function (wd) { var tr = line ? line + " " + wd : wd; if (x.measureText(tr).width > max && line) { out.push(line); line = wd; } else line = tr; });
        out.push(line); out.wide = Math.max.apply(null, out.map(function (l) { return x.measureText(l).width; })); return out;
      }
      var max = n.w - 48; n.l = wrap(max);
      while ((n.l.length > (n.w > 400 ? 2 : 3) || n.l.wide > max) && n.fs > 34) { n.fs -= 2; n.l = wrap(max); }
      for (var m = max; m > 120; m -= 8) { var tryL = wrap(m); if (tryL.length > n.l.length || tryL.wide > m) break; n.l = tryL; }   // even lines, no word left alone
      n.lh = n.fs * 1.16; n.h = 74 + n.l.length * n.lh + 22;
    });
    x.lineWidth = 7; x.lineCap = "round"; x.strokeStyle = x.fillStyle = "#DE8E7C";
    function inside(n, px, py, pad) { return Math.abs(px - n.x) < n.w / 2 + pad && Math.abs(py - n.y) < n.h / 2 + pad; }
    node.forEach(function (n, k) {
      var to = node[(k + 1) % 4], a = -Math.PI / 2 + k * Math.PI / 2, s = null, e = null, i, th, px, py;
      for (i = 0; i <= 180; i++) {
        th = a + i * Math.PI / 360; px = cx + rx * Math.cos(th); py = cy + ry * Math.sin(th);
        if (s === null) { if (!inside(n, px, py, 10)) s = th; } else if (inside(to, px, py, 24)) { e = th; break; }
      }
      if (s === null || e === null || e - s < 0.06) return;
      px = cx + rx * Math.cos(e); py = cy + ry * Math.sin(e);
      x.beginPath(); x.ellipse(cx, cy, rx, ry, 0, s, e - 0.03); x.stroke();
      x.save(); x.translate(px, py); x.rotate(Math.atan2(ry * Math.cos(e), -rx * Math.sin(e)));
      x.beginPath(); x.moveTo(16, 0); x.lineTo(-14, -17); x.lineTo(-14, 17); x.closePath(); x.fill(); x.restore();
    });
    node.forEach(function (n) {
      var y = n.y - n.h / 2;
      x.save(); x.shadowColor = "rgba(62,43,41,.12)"; x.shadowBlur = 30; x.shadowOffsetY = 10; x.fillStyle = "#FFF9FA";
      box(x, n.x - n.w / 2, y, n.w, n.h, 34); x.fill(); x.restore();
      x.lineWidth = 2; x.strokeStyle = "#EEDAE0"; box(x, n.x - n.w / 2, y, n.w, n.h, 34); x.stroke();
      x.textAlign = "center"; x.fillStyle = "#A17E8B"; x.font = "600 32px " + SANS; x.fillText(n.t, n.x, y + 50);
      x.fillStyle = "#3E2B29"; x.font = "400 " + n.fs + "px " + SERIF;
      n.l.forEach(function (l, k) { x.fillText(l, n.x, y + 60 + (k + 1) * n.lh); });
    });
    GSStar.draw(x, cx, cy, 236, { mood: "calm" });

    // the water: how much of it they notice
    var top = 1130;
    [["#C5D6CE", -34, 0.6, 0.6], ["#A3BFB2", -16, 0.75, 2.4], ["#88AA9B", 0, 1, 4.1]].forEach(function (b) {
      x.beginPath(); x.moveTo(0, H); for (var i = 0; i <= W; i += 8) x.lineTo(i, wy(i, b[3]) + b[1]); x.lineTo(W, H); x.closePath(); x.globalAlpha = b[2]; x.fillStyle = b[0]; x.fill(); x.globalAlpha = 1;
    });
    function wy(i, ph) { return top + 13 * Math.sin(i * 0.0125 + ph); }
    var lv = +A.aware[0] || 0;
    if (lv) {
      var x0 = 150, x1 = W - 150, bx = x0 + (x1 - x0) * (lv - 1) / 4, yy = top + 72;
      x.lineWidth = 6; x.strokeStyle = "rgba(255,249,250,.65)"; x.beginPath(); x.moveTo(x0, yy); x.lineTo(x1, yy); x.stroke();
      x.fillStyle = "#FFF9FA"; for (var k = 0; k < 5; k++) { x.beginPath(); x.arc(x0 + (x1 - x0) * k / 4, yy, 8, 0, 7); x.fill(); }
      x.beginPath(); x.arc(bx, yy, 24, 0, 7); x.fillStyle = "#8E4B55"; x.fill(); x.lineWidth = 6; x.strokeStyle = "#FFF9FA"; x.stroke();
      x.font = "600 34px " + SANS; x.fillStyle = "#2F463C"; x.textAlign = "left"; x.fillText("without noticing", 60, yy + 68); x.textAlign = "right"; x.fillText("on purpose", W - 60, yy + 68);
    }
    x.textAlign = "center"; x.fillStyle = "#FFF9FA"; x.font = "500 30px " + SANS; x.fillText("gentleskin.app/skin-picking-test", W / 2, H - 28);
  }
  function box(x, a, b, w, h, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }
  function spoken() {
    function l(q) { return or(words(q, 0)); }
    var b = Q[0].o.filter(function (o) { return has("body", o[0]); }).map(function (o) { return o[1]; }).join(", "), s = ["Drawing of your picking pattern."];
    if (b) s.push("Your fingers: " + b.toLowerCase() + "."); var st = words("place", 0).concat(words("when", 0)).join(", ");
    if (st) s.push("It starts " + st + "."); if (l("before")) s.push("Before: " + l("before") + ".");
    if (l("finds")) s.push("Your fingers go for " + l("finds") + "."); if (l("gets")) s.push("What you get: " + l("gets") + ".");
    return s.join(" ");
  }

  function result() {
    clearTimeout(busy); track("web_test_done", everything());
    $("pt").hidden = true; $("pr").hidden = false;
    $("pr-line").textContent = headline(); $("pr-name").hidden = !A.body.length; care(); $("pr-when").hidden = !$("pr-care").hidden;
    $("pr-tips").innerHTML = tips().map(function (t) { return "<li><small>" + t.p + "</small><strong>" + t.t + "</strong><p>" + t.x + "</p></li>"; }).join("");
    var c = $("pr-pic"); c.setAttribute("aria-label", spoken());
    picture(c);
    if (document.fonts && document.fonts.load) Promise.all([document.fonts.load("400 44px Castoro"), document.fonts.load("600 32px 'Albert Sans'"), document.fonts.load("400 32px 'Albert Sans'")]).then(function () { picture(c); }).catch(function () {});
    scrollTo({ top: 0, behavior: "auto" }); $("pr-line").focus({ preventScroll: true });
  }
  $("pr").addEventListener("click", function (ev) {
    var a = ev.target.closest && ev.target.closest("a[href]");
    if (a) step("link", { to: a.host === location.host ? a.pathname : a.host, label: a.textContent.trim() });
  });
  $("pr-again").onclick = function () {
    step("restart");
    Q.forEach(function (q) { A[q.id] = []; }); at = 0; sent = {}; shown = {}; begun = false; line();
    $("pr").hidden = true; $("pt").hidden = false; $("pr-tips").innerHTML = $("pr-care").innerHTML = $("pr-line").textContent = "";
    ask(false); star.run(); scrollTo({ top: 0, behavior: "auto" });
  };
  $("pr-save").onclick = function () {
    step("picture");
    $("pr-pic").toBlob(function (blob) {
      if (!blob) return;
      var name = "my-picking-pattern.png", touch = matchMedia("(pointer: coarse)").matches, file = null;
      try { file = new File([blob], name, { type: "image/png" }); } catch (e) {}
      // On a phone the share sheet is where "Save Image" lives.
      if (touch && file && navigator.canShare && navigator.canShare({ files: [file] })) { navigator.share({ files: [file] }).catch(function () {}); return; }
      var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
    }, "image/png");
  };

  line(); ask(false); star.run();
})();
