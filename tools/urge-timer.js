// The urge timer: the app's wave (Gentleskin/Views/UrgeEngine.swift, Water.metal) in the browser.
// It comes up on its own, waits at its highest until a finger is on the water, then goes down.
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var stage = $("ut"), top = $("ut-water"), under = $("ut-light");
  if (!stage || !window.GSStar) return;
  var ctx = top.getContext("2d");
  var reduced = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  var mouse = !!(window.matchMedia && matchMedia("(hover: hover) and (pointer: fine)").matches);
  var DOTS = 22, CREST_FROM = 0.22, CREST_TO = 0.55;   // shared/config.toml [urge]
  var FAR = [197, 214, 206], MID = [163, 191, 178], NEAR = [136, 170, 155];
  var CONFETTI = ["#DE8E7C", "#8E4B55", "#E9C468", "#6E9176", "#C68A4E", "#E5B8AC"];
  function track(n, p) { if (window.posthog && posthog.capture) posthog.capture(n, p || {}); }

  var W = 0, H = 0, dpr = 1;
  var phase = "idle";          // idle, ride, done
  var seconds = 60, waveT = 0, e = 0.85, presence = 0, held = false;
  var time = 0, surf = 0, surfRate = 1, last = 0;
  var down = false, over = false, byKey = false, px = 0, py = 0, vx = 0, vy = 0, grabbed = false;
  var sx = 0, sy = 0, air = null, subAt = null, launch = false, ripples = [], rippleClock = 0, bits = [];
  var mood = "anxious", prevMood = "anxious", moodAt = -1, blinkAt = 2.4, wake = null;

  // ---------- Size ----------
  function size() {
    dpr = Math.min(2.5, window.devicePixelRatio || 1);
    var w = stage.clientWidth, h = stage.clientHeight;
    if (sx) sx = sx * w / (W || w); else sx = w / 2;
    W = w; H = h;
    [top, under].forEach(function (c) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); });
    if (gl) gl.viewport(0, 0, under.width, under.height);
  }

  // ---------- The water ----------
  function waterHeight() { return H * 0.17 + 24 + e * H * 0.33; }
  function amp() { return 7 + 5 * e; }
  function surfY(x) { return H - waterHeight() + amp() * Math.sin(x * 0.02 + surf * 1.5) + 4 * Math.sin(x * 0.045 - surf * 1.7); }

  // The app's water light (Water.metal) as a fragment shader; flat bands if there is no WebGL.
  var gl = null, U = {};
  (function () {
    var g = under.getContext("webgl", { premultipliedAlpha: true, antialias: false });
    if (!g) return;
    var vs = "attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }";
    var fs = [
      "precision highp float;",
      "uniform vec2 size; uniform float dpr, base, a1, rise, t; uniform vec3 ph1, ph2; uniform vec3 far, mid, near;",
      "float wave(float x, float p1, float p2){ return base + a1*sin(x*.02 + p1) + 4.*sin(x*.045 + p2); }",
      "float caustic(vec2 p){",
      "  vec2 q = p*vec2(.02,.055);",
      "  q += .55*vec2(sin(q.y*1.7 + t*.55), cos(q.x*1.4 - t*.47));",
      "  float v1 = sin(q.x*2.1 + t*.6) + sin(q.y*2.6 - t*.4);",
      "  float v2 = sin((q.x+q.y)*1.6 + t*.35) + sin((q.x-q.y)*1.9 - t*.5);",
      "  return max(1. - smoothstep(0.,.1,abs(v1)), (1. - smoothstep(0.,.1,abs(v2)))*.8);",
      "}",
      "vec4 lay(vec4 c, vec3 col, float a){ return vec4(col*a + c.rgb*(1.-a), a + c.a*(1.-a)); }",
      "void main(){",
      "  vec2 pos = vec2(gl_FragCoord.x, size.y*dpr - gl_FragCoord.y)/dpr;",
      "  float s = wave(pos.x, ph1.z, ph2.z), depth = pos.y - s, px = .75/dpr;",
      "  float bend = smoothstep(0., 36., depth);",
      "  vec2 q = pos + vec2(sin(pos.y*.045 + t*1.6)*2.4 + sin(pos.x*.031 + t*1.1)*1.1, cos(pos.x*.038 + t*1.3)*1.5)*bend;",
      "  vec4 c = vec4(0.);",
      "  float f = q.y - (wave(q.x, ph1.x, ph2.x) - rise), m = q.y - (wave(q.x, ph1.y, ph2.y) - rise*.45);",
      "  c = lay(c, far, .6*smoothstep(-px, px, f));",
      "  c = lay(c, mid, .7*smoothstep(-px, px, m));",
      "  c = lay(c, near, .94*smoothstep(-px, px, depth));",
      "  if (depth > -2.) {",
      "    float deep = smoothstep(0., max(80., size.y - s), depth);",
      "    c.rgb *= 1. - vec3(.13,.09,.07)*deep;",
      "    float band = smoothstep(4.,22.,depth)*(1. - smoothstep(50.,180.,depth));",
      "    c.rgb += vec3(.95,1.,.97)*caustic(pos)*band*.10*c.a;",
      "    float line = 1. - smoothstep(0., 5., abs(depth - 1.5));",
      "    float glint = smoothstep(.82, 1., sin(pos.x*.09 - t*1.7)*sin(pos.x*.023 + t*.6));",
      "    c.rgb += vec3(line*glint*.35)*c.a;",
      "  }",
      "  gl_FragColor = clamp(c, 0., 1.);",
      "}"].join("\n");
    function sh(type, src) { var s = g.createShader(type); g.shaderSource(s, src); g.compileShader(s); return g.getShaderParameter(s, g.COMPILE_STATUS) ? s : null; }
    var a = sh(g.VERTEX_SHADER, vs), b = sh(g.FRAGMENT_SHADER, fs), p = g.createProgram();
    if (!a || !b) return;
    g.attachShader(p, a); g.attachShader(p, b); g.linkProgram(p);
    if (!g.getProgramParameter(p, g.LINK_STATUS)) return;
    g.useProgram(p);
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
    g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
    var at = g.getAttribLocation(p, "p"); g.enableVertexAttribArray(at); g.vertexAttribPointer(at, 2, g.FLOAT, false, 0, 0);
    ["size", "dpr", "base", "a1", "rise", "t", "ph1", "ph2", "far", "mid", "near"].forEach(function (n) { U[n] = g.getUniformLocation(p, n); });
    [["far", FAR], ["mid", MID], ["near", NEAR]].forEach(function (c) { g.uniform3f(U[c[0]], c[1][0] / 255, c[1][1] / 255, c[1][2] / 255); });
    under.addEventListener("webglcontextlost", function () { gl = null; under.style.display = "none"; });
    gl = g;
  })();

  function drawWater() {
    var rise = 14 + 14 * e;
    if (gl) {
      gl.uniform2f(U.size, W, H); gl.uniform1f(U.dpr, dpr); gl.uniform1f(U.base, H - waterHeight());
      gl.uniform1f(U.a1, amp()); gl.uniform1f(U.rise, rise); gl.uniform1f(U.t, time % 10000);
      gl.uniform3f(U.ph1, surf * 0.9 + 2.5, surf * 1.2 + 1.2, surf * 1.5);
      gl.uniform3f(U.ph2, -surf * 1.7 + 2.5, -surf * 1.7 + 1.2, -surf * 1.7);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    } else {
      [[FAR, 0.6, 0.9, 2.5, rise], [MID, 0.7, 1.2, 1.2, rise * 0.45], [NEAR, 0.94, 1.5, 0, 0]].forEach(function (l) {
        ctx.beginPath(); ctx.moveTo(0, H);
        for (var x = 0; x <= W + 6; x += 6) ctx.lineTo(x, H - waterHeight() + amp() * Math.sin(x * 0.02 + surf * l[2] + l[3]) + 4 * Math.sin(x * 0.045 - surf * 1.7 + l[3]) - l[4]);
        ctx.lineTo(W, H); ctx.closePath();
        ctx.fillStyle = "rgba(" + l[0].join(",") + "," + l[1] + ")"; ctx.fill();
      });
    }
    // the foam line on the front wave
    ctx.beginPath();
    for (var x = 0; x <= W + 6; x += 6) ctx.lineTo(x, surfY(x));
    ctx.lineWidth = 2.2; ctx.lineCap = "round"; ctx.strokeStyle = "rgba(240,247,242,.6)"; ctx.stroke();
  }

  // ---------- The ride ----------
  function ss(x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }
  function envelope(t) { return t < 0.12 ? 0.82 + 0.18 * ss(t / 0.12) : 1 - ss((t - 0.12) / 0.88); }
  function touching() { return down || byKey || (mouse && over); }

  function step(dt) {
    time += dt;
    surfRate += ((held ? 0.25 : 1) - surfRate) * Math.min(1, dt * 2.2);
    surf += dt * surfRate * (reduced ? 0.35 : 1);
    var on = touching();
    if (phase === "ride") {
      presence = on ? Math.min(1, presence + dt * 4) : Math.max(0, presence - dt / 0.9);
      var crest = waveT >= CREST_FROM && waveT < CREST_TO, go = !crest || presence > 0.05;
      held = crest && !go;
      if (go) waveT = Math.min(1, waveT + dt / seconds);
      if (waveT >= 1) finish();
    }
    var want = phase === "idle" ? 0.85 + 0.02 * Math.sin(time * 1.1) : phase === "ride" ? envelope(waveT) : 0.04;
    e += (want - e) * Math.min(1, dt * (phase === "done" ? 1.6 : 8));

    if ((down || (mouse && over)) && phase === "ride" && !reduced) {
      rippleClock += dt;
      if (rippleClock > 0.18 && py > surfY(px) - 6) { rippleClock = 0; ripples.push({ x: px, y: py, r: 6, a: 0.5 }); }
    }
    ripples.forEach(function (r) { r.r += dt * 44; r.a -= dt * 0.6; });
    ripples = ripples.filter(function (r) { return r.a > 0; });
    stepStar(dt, on);
    bits.forEach(function (b) { b.v[1] += 420 * dt; b.x += b.v[0] * dt; b.y += b.v[1] * dt; b.r += b.w * dt; b.life -= dt / 1.5; });
    bits = bits.filter(function (b) { return b.life > 0; });
    sound.level(e, held);
  }

  function splash(n, s) {
    if (reduced) return;
    for (var i = 0; i < n; i++) ripples.push({ x: sx + (i - n / 2) * 13 + 6, y: surfY(sx) + 9, r: 3 + i * 2.4, a: 0.55 });
    if (s && navigator.vibrate) try { navigator.vibrate(8); } catch (x) {}
  }
  function buoy() {   // held under never lasts: up it comes
    var depth = Math.max(10, sy - surfY(sx));
    subAt = null; grabbed = false;
    air = { vx: 0, vy: -(430 + depth * 3.2), rot: 0, rv: Math.sin(time * 7) >= 0 ? 1.8 : -1.8 };
    splash(5, true);
  }
  function stepStar(dt, on) {
    var ws = surfY(sx);
    if (air) {
      air.vy += 1500 * dt; sx += air.vx * dt; sy += air.vy * dt; air.rot += air.rv * dt;
      if (sx < 50) { sx = 50; air.vx = Math.abs(air.vx) * 0.6; }
      if (sx > W - 50) { sx = W - 50; air.vx = -Math.abs(air.vx) * 0.6; }
      ws = surfY(sx) - 14;
      if (air.vy > 0 && sy >= ws) { sy = ws; air = null; splash(6, true); }
      return;
    }
    if (launch) { launch = false; buoy(); return; }
    var bob = ws - 14 + Math.sin(time * 2.2) * 4, tx;
    if (phase === "ride" && (down || (mouse && over)) && !byKey) {
      tx = Math.max(60, Math.min(W - 60, px)); sx += (tx - sx) * Math.min(1, dt * 4);
      if (subAt !== null) {
        if (py < ws - 10 || time - subAt > 0.9) buoy();
        else sy += (Math.min(Math.max(py, ws + 24), ws + 110) - sy) * Math.min(1, dt * 8);
      } else if (grabbed && down && !reduced && py > ws + 30) { subAt = time; splash(4, true); }
      else sy = bob;
    } else if (subAt !== null) buoy();
    else {
      // before the ride the star follows the ghost finger, as it will follow a real one
      tx = phase === "idle" && !reduced ? ghostX(time) : W / 2 + Math.sin(time * 0.9) * 10;
      sx += (tx - sx) * Math.min(1, dt * (phase === "done" ? 1.5 : 4)); sy = bob;
    }
  }
  function ghostX(t) { return W * 0.5 + Math.min(W * 0.3, 210) * Math.sin(t * 0.9); }

  // ---------- Drawing ----------
  function face() {
    var a = phase === "done" ? -1 : air || subAt !== null ? 1 : e * 0.95 * (1 - 0.7 * presence);
    var worried = mood === "anxious" || mood === "startled";
    var m = a < 0 ? "happy" : a >= 0.95 ? "startled" : a >= (worried ? 0.25 : 0.35) ? "anxious" : "calm";
    if (m !== mood) { prevMood = mood; mood = m; moodAt = time; }
    if (time >= blinkAt + 0.16) blinkAt = time + 1.6 + Math.random() * 3.6;
    return a;
  }
  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    drawWater();
    ripples.forEach(function (r) {
      ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, 7); ctx.lineWidth = 1.4;
      ctx.strokeStyle = "rgba(255,246,244," + Math.max(0, r.a) + ")"; ctx.stroke();
    });
    var a = face(), S = (52 + 26 * e) / 0.9 * (W > 700 ? 1.3 : 1.08);
    GSStar.draw(ctx, sx, sy, S, {
      mood: mood, prev: prevMood, mix: moodAt < 0 ? 1 : Math.min(1, (time - moodAt) / 0.3), alpha: subAt !== null ? 0.8 : 1,
      blink: time >= blinkAt && time < blinkAt + 0.16, tremble: reduced ? 0 : time,
      rot: air ? air.rot : reduced ? 0 : Math.sin(time * 1.3) * 0.05 + (a > 0.5 ? a * 0.035 * Math.sin(time * 11) : 0)
    });
    if (phase === "idle") ghost();
    bits.forEach(function (b) {
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.r); ctx.globalAlpha = Math.min(1, b.life * 2);
      ctx.fillStyle = b.c; ctx.fillRect(-4, -2.5, 8, 5); ctx.restore();
    });
  }
  function ghost() {   // the instruction, acted out: a touch gliding over the water
    var y = surfY(W / 2) + Math.min(74, waterHeight() * 0.32), x = reduced ? W / 2 : ghostX(time), i;
    if (!reduced) for (i = 0; i < 5; i++) {
      var age = time % 0.45 + i * 0.45, r = 8 + age * 26;
      ctx.beginPath(); ctx.ellipse(ghostX(time - age), y, r, r * 0.45, 0, 0, 7);
      ctx.lineWidth = 1.5; ctx.strokeStyle = "rgba(255,246,244," + Math.max(0, 0.5 - age * 0.24) + ")"; ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(x, y, 19, 0, 7); ctx.fillStyle = "rgba(255,246,244,.6)"; ctx.fill();
    ctx.lineWidth = 1.5; ctx.strokeStyle = "rgba(142,75,85,.5)"; ctx.stroke();
  }

  // ---------- Words ----------
  var dots = $("ut-dots"), shownDots = -1, shownState = "", shownLeft = "";
  for (var i = 0; i < DOTS; i++) dots.appendChild(document.createElement("i"));
  function clock(s) { s = Math.ceil(s); return Math.floor(s / 60) + ":" + ("0" + s % 60).slice(-2); }
  function words(s) { return s < 60 ? s + " seconds" : s === 60 ? "1 minute" : s / 60 + " minutes"; }
  function say() {
    if (phase !== "ride") return;
    var n = Math.floor(waveT * DOTS + 0.001), st = held ? (byKey === false && keyRide ? "Paused" : mouse ? "Paused, come back to the water" : "Paused, touch the water") : "The wave is passing";
    if (n !== shownDots) { shownDots = n; Array.prototype.forEach.call(dots.children, function (d, k) { d.className = k < n ? "on" : ""; }); }
    if (st !== shownState) { shownState = st; $("ut-state").textContent = st; stage.classList.toggle("held", held); }
    var l = clock((1 - waveT) * seconds);
    if (l !== shownLeft) { shownLeft = l; $("ut-left").textContent = l; }
  }
  if (mouse) $("ut-how").textContent = "Click the water and keep your mouse on it until the urge to pick passes.";

  // ---------- Moving between idle, ride and done ----------
  var keyRide = false;
  function show() {
    $("ut-idle").hidden = phase !== "idle"; $("ut-ride").hidden = phase !== "ride"; $("ut-done").hidden = phase !== "done";
    $("ut-key").hidden = phase === "done"; $("ut-sound").hidden = phase === "done";
    $("ut-key").textContent = phase === "ride" ? (byKey ? "Pause" : "Carry on") : "Start the wave";
  }
  function start() {
    phase = "ride"; waveT = 0; presence = 1; held = false; shownDots = -1; shownState = shownLeft = "";
    show(); say(); awake(true); track("web_timer_start", { seconds: seconds });
  }
  function idle() { phase = "idle"; waveT = 0; presence = 0; held = false; byKey = keyRide = false; stage.classList.remove("held"); awake(false); show(); }
  function finish() {
    phase = "done"; held = false; byKey = false; down = false; awake(false); stage.classList.remove("held");
    var n = 1; try { n = (parseInt(localStorage.getItem("gs_waves"), 10) || 0) + 1; localStorage.setItem("gs_waves", n); } catch (x) {}
    $("ut-done-line").textContent = "You waited " + words(seconds) + ".";
    $("ut-count").hidden = n < 2; $("ut-count").textContent = n + " waves finished on this device.";
    $("ut-ask").hidden = false; $("ut-quiet-next").hidden = $("ut-still-next").hidden = true;
    show(); $("ut-done-t").focus({ preventScroll: true });
    if (!reduced) for (var i = 0; i < 22; i++) {
      var a = i / 22 * Math.PI * 2, v = 150 + Math.random() * 130;
      bits.push({ x: sx, y: sy - 10, v: [Math.cos(a) * v, Math.sin(a) * v - 160], r: a, w: (Math.random() - 0.5) * 12, life: 1, c: CONFETTI[i % 6] });
    }
    track("web_timer_done", { seconds: seconds });
  }
  function setLength(s) {
    seconds = s;
    Array.prototype.forEach.call($("ut-lengths").children, function (b) { b.setAttribute("aria-pressed", String(+b.dataset.s === s)); });
  }
  $("ut-lengths").addEventListener("click", function (ev) { var b = ev.target.closest("button"); if (b) setLength(+b.dataset.s); });
  $("ut-quieter").onclick = function () { $("ut-ask").hidden = true; $("ut-quiet-next").hidden = false; track("web_timer_after", { urge: "quieter" }); };
  $("ut-still").onclick = function () {
    var next = seconds < 60 ? 60 : seconds < 180 ? 180 : 300;
    $("ut-longer").textContent = "Ride " + words(next); $("ut-longer").dataset.s = next;
    $("ut-ask").hidden = true; $("ut-still-next").hidden = false; track("web_timer_after", { urge: "still" });
  };
  $("ut-longer").onclick = function () { setLength(+this.dataset.s); idle(); start(); presence = 0; };
  Array.prototype.forEach.call(document.querySelectorAll(".ut .again"), function (b) { b.onclick = idle; });

  // ---------- The finger ----------
  function at(ev) {
    var r = top.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top, now = performance.now();
    var dt = Math.max(8, now - (at.t || 0)) / 1000;
    if (dt < 0.1) { vx = vx * 0.5 + (x - px) / dt * 0.5; vy = vy * 0.5 + (y - py) / dt * 0.5; } else { vx = vy = 0; }
    at.t = now; px = x; py = y;
  }
  var began = null;   // a first touch might be someone scrolling past
  top.addEventListener("pointerdown", function (ev) {
    if (ev.button || phase === "done") return;
    at(ev); vx = vy = 0; byKey = false; down = true; over = true;
    grabbed = Math.hypot(px - sx, py - sy) < 62;
    if (phase === "idle") {
      if (py < H - waterHeight() - 60) { down = false; return; }   // above the water and the star
      began = { t: performance.now(), x: ev.clientX, y: ev.clientY, touch: ev.pointerType === "touch" };
      start();
    }
    if (ev.pointerType !== "touch" && top.setPointerCapture) try { top.setPointerCapture(ev.pointerId); } catch (x) {}
    show();
  });
  top.addEventListener("pointermove", function (ev) { at(ev); over = true; });
  top.addEventListener("pointerleave", function () { over = false; });
  function up(ev) {
    if (!down) return;
    down = false; if (ev && ev.pointerType === "touch") over = false;
    var sp = Math.hypot(vx, vy);
    if (phase === "ride" && !air && !reduced) {
      if (subAt !== null) launch = true;
      else if (grabbed && sp > 520 && performance.now() - at.t < 80) {   // a flick tosses the star
        air = { vx: Math.max(-620, Math.min(620, vx * 0.8)), vy: Math.max(-860, Math.min(-420, vy * 0.85)), rot: 0, rv: (vx >= 0 ? 1 : -1) * (2.5 + Math.min(6, sp / 300)) };
        splash(3, true);
      }
    }
    grabbed = false; began = null;
  }
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", up);
  // Scrolling: a quick vertical swipe that starts on the water scrolls the page and starts nothing.
  // Once a ride is on, the water keeps the finger; the page scrolls from anywhere else.
  top.addEventListener("touchmove", function (ev) {
    if (phase !== "ride") return;
    if (began && began.touch && performance.now() - began.t < 260) {
      var t = ev.touches[0], dx = Math.abs(t.clientX - began.x), dy = Math.abs(t.clientY - began.y);
      if (dy > 8 && dy > dx * 1.4 && !(grabbed)) { began = null; down = over = false; idle(); return; }
    }
    if (ev.cancelable) ev.preventDefault();
  }, { passive: false });
  top.addEventListener("contextmenu", function (ev) { ev.preventDefault(); });
  // Keyboard and screen readers, or anyone who can't hold: one button, no holding.
  $("ut-key").onclick = function () {
    if (phase === "idle") { byKey = keyRide = true; start(); }
    else if (phase === "ride") { byKey = !byKey; keyRide = true; if (!byKey) presence = 0; }
    show();
  };

  function awake(on) {   // keep the phone's screen on while a wave is up
    if (!on) { if (wake) { wake.release().catch(function () {}); wake = null; } return; }
    if (navigator.wakeLock && navigator.wakeLock.request) navigator.wakeLock.request("screen").then(function (w) { if (phase === "ride") wake = w; else w.release(); }).catch(function () {});
  }
  document.addEventListener("visibilitychange", function () { if (!document.hidden && phase === "ride") awake(true); if (document.hidden) { down = over = false; sound.sleep(); } else sound.wake(); });

  // ---------- The sea (UrgeSound.swift's: filtered noise that swells with the wave) ----------
  var sound = (function () {
    var ac = null, out, low, foam, on = false, a = 0, b = 0.37, t0 = 0;
    function wash(p) { return p < 0.3 ? ss(p / 0.3) : 1 - ss((p - 0.3) / 0.7); }
    function build() {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      var n = ac.sampleRate * 6, buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0), br = 0, i;
      for (i = 0; i < n; i++) { var w = Math.random() * 2 - 1; br = (br + 0.02 * w) / 1.02; d[i] = 0.55 * br * 3.5 + 0.45 * w; }
      for (i = 0; i < 4000; i++) d[i] = d[i] * (i / 4000) + d[n - 4000 + i] * (1 - i / 4000);   // no seam when it loops
      var src = ac.createBufferSource(); src.buffer = buf; src.loop = true; src.loopEnd = (n - 4000) / ac.sampleRate;
      var f1 = ac.createBiquadFilter(), f2 = ac.createBiquadFilter(), hp = ac.createBiquadFilter();
      f1.type = f2.type = "lowpass"; f1.Q.value = f2.Q.value = 0.4; hp.type = "highpass"; hp.frequency.value = 2600;
      low = { f: [f1.frequency, f2.frequency], g: ac.createGain() }; foam = ac.createGain(); out = ac.createGain();
      low.g.gain.value = foam.gain.value = out.gain.value = 0;
      src.connect(f1); f1.connect(f2); f2.connect(low.g); low.g.connect(out);
      src.connect(hp); hp.connect(foam); foam.connect(out); out.connect(ac.destination); src.start();
    }
    return {
      toggle: function () {
        on = !on;
        if (on && !ac) try { build(); } catch (x) { on = false; }
        if (ac) { if (on) ac.resume(); out.gain.setTargetAtTime(on ? 1 : 0, ac.currentTime, 0.35); }
        return on;
      },
      level: function (l, hold) {
        if (!on || !ac) return;
        var now = ac.currentTime, dt = Math.min(0.1, now - t0); t0 = now;
        var per = 8 - 2.6 * l; a = (a + dt / per) % 1; b = (b + dt / (per * 1.37)) % 1;
        var s = Math.max(wash(a), 0.6 * wash(b)), fc = 180 + 1300 * s * (0.35 + 0.65 * l), calm = hold ? 0.55 : 1;
        low.f.forEach(function (f) { f.setTargetAtTime(fc, now, 0.06); });
        low.g.gain.setTargetAtTime((0.3 + 0.7 * s) * (0.45 + 0.55 * l) * 1.3 * calm, now, 0.08);
        foam.gain.setTargetAtTime(s * s * s * 0.05 * l * calm, now, 0.08);
      },
      sleep: function () { if (ac && on) ac.suspend(); }, wake: function () { if (ac && on) ac.resume(); }
    };
  })();
  function mark(on) { var b = $("ut-sound"); b.setAttribute("aria-pressed", String(on)); b.querySelector(".ut-waves").style.display = on ? "" : "none"; b.querySelector(".ut-mute").style.display = on ? "none" : ""; }
  mark(false);
  $("ut-sound").onclick = function () { mark(sound.toggle()); };

  // ---------- Go ----------
  size();
  if (window.ResizeObserver) new ResizeObserver(size).observe(stage); else window.addEventListener("resize", size);
  sy = surfY(sx) - 14; face(); prevMood = mood; moodAt = -1;
  var visible = true;
  if (window.IntersectionObserver) new IntersectionObserver(function (en) { visible = en[en.length - 1].isIntersecting; }).observe(stage);
  function frame(now) {
    requestAnimationFrame(frame);
    var dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000)); last = now;
    if (!visible && phase !== "ride") return;
    step(dt); draw(); say();
  }
  requestAnimationFrame(frame);
  show();
})();
