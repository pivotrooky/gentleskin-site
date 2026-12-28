// The star, drawn the way the app draws it (Gentleskin/Mascot.swift, MascotArt; StarGeometry.swift).
// One body, one light; only the face changes. Used by /urge-timer/ and /skin-picking-test/.
window.GSStar = (function () {
  var C = { light: "#E8AA9A", fill: "#DE8E7C", deep: "#D27E6A", stroke: "#C06B54", ink: "#4A2E22", glint: "#FFF6F4", blush: "196,100,63" };

  // The app's seeded shape: LCG seed 909, five plump arms in a 140-point space.
  var points = (function () {
    var x = 909, pts = [], c = 70;
    function next() { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; return x / 4294967296; }
    var outer = 63, inner = 49, spin = next() * Math.PI * 2;
    for (var i = 0; i < 5; i++) {
      var at = spin + i * 2 * Math.PI / 5, av = at + Math.PI / 5;
      var oj = outer * (0.95 + next() * 0.1), ij = inner * (0.92 + next() * 0.16);
      pts.push([c + Math.cos(at) * oj, c + Math.sin(at) * oj], [c + Math.cos(av) * ij, c + Math.sin(av) * ij]);
    }
    return pts;
  })();

  function trace(ctx, k) {   // closed Catmull-Rom through the points, scaled by k about the middle
    var p = points.map(function (q) { return [70 + (q[0] - 70) * k, 70 + (q[1] - 70) * k]; }), m = p.length;
    ctx.beginPath(); ctx.moveTo(p[0][0], p[0][1]);
    for (var i = 0; i < m; i++) {
      var a = p[(i - 1 + m) % m], b = p[i], c = p[(i + 1) % m], d = p[(i + 2) % m];
      ctx.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]);
    }
    ctx.closePath();
  }

  function body(ctx) {
    var g = ctx.createRadialGradient(50, 44, 0, 50, 44, 96);
    g.addColorStop(0, C.light); g.addColorStop(0.5, C.fill); g.addColorStop(1, C.deep);
    trace(ctx, 1); ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = C.stroke; ctx.stroke();
    g = ctx.createLinearGradient(44, 30, 92, 116);
    g.addColorStop(0, "rgba(255,255,255,.22)"); g.addColorStop(1, "rgba(255,255,255,.03)");
    trace(ctx, 0.78); ctx.fillStyle = g; ctx.fill();
    // the glint on the upper-left arm (a soft gradient: Safari has no canvas blur)
    ctx.save(); ctx.translate(45, 43); ctx.rotate(-38 * Math.PI / 180); ctx.scale(1, 0.42);
    g = ctx.createRadialGradient(0, 0, 0, 0, 0, 10);
    g.addColorStop(0, "rgba(255,255,255,.46)"); g.addColorStop(0.5, "rgba(255,255,255,.34)"); g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 10, 0, 7); ctx.fill(); ctx.restore();
    [47, 93].forEach(function (x) {
      g = ctx.createRadialGradient(x, 76, 0, x, 76, 7.5);
      g.addColorStop(0, "rgba(" + C.blush + ",.30)"); g.addColorStop(1, "rgba(" + C.blush + ",0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, 76, 7.5, 0, 7); ctx.fill();
    });
  }

  function face(ctx, mood, o) {
    var blink = o.blink, dx = (o.lookX || 0) * 2.6, dy = (o.lookY || 0) * 1.8, tr = o.tremble || 0;
    ctx.lineCap = "round"; ctx.strokeStyle = C.ink; ctx.fillStyle = C.ink;
    function dot(x, y, r, col) { ctx.fillStyle = col || C.ink; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); }
    function curve(w, x0, y0, cx, cy, x1, y1) { ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(cx, cy, x1, y1); ctx.stroke(); }
    function shut() { curve(3.4, 52, 65, 57, 65, 62, 65); curve(3.4, 78, 65, 83, 65, 88, 65); }
    function dots() {
      if (blink) return shut();
      [57, 83].forEach(function (x) { dot(x + dx, 65 + dy, 3.9); dot(x + dx + 1.3, 65 + dy - 1.4, 1.05, "rgba(255,246,244,.9)"); });
    }
    function glossy(y, r, two) {
      [57, 83].forEach(function (x) {
        dot(x + dx, y + dy, r); dot(x + dx + 2.2, y + dy - 2.1, 2.1, "rgba(255,246,244,.95)");
        if (two) dot(x + dx - 1.4, y + dy + 2.1, 1, "rgba(255,246,244,.95)");
      });
    }
    switch (mood) {
      case "neutral": dots(); curve(3.4, 61, 79, 70, 79, 79, 79); break;
      case "soft": dots(); curve(3.2, 64, 78.8, 70, 81.2, 76, 78.8); break;
      case "worried": dots(); curve(3.2, 62, 81.2, 70, 78.4, 78, 81.2); break;
      case "tense": dots(); curve(3.6, 65, 79.6, 70, 79.2, 75, 79.6); break;
      case "happy": curve(3.4, 51, 66, 57, 59, 63, 66); curve(3.4, 77, 66, 83, 59, 89, 66); curve(3.6, 58, 77, 70, 89, 82, 77); break;
      case "sleepy": curve(3.4, 51, 65, 57, 70, 63, 65); curve(3.4, 77, 65, 83, 70, 89, 65); curve(3.2, 63, 79, 70, 84, 77, 79); break;
      case "sad": glossy(65.5, 6, true); curve(3.2, 63.5, 82.4, 70, 77.4, 76.5, 82.4); break;
      case "anxious":
        glossy(64, 6.4, false);
        var w = tr ? Math.sin(tr * 8) * 0.9 : 0;
        ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(64, 80 + w);
        ctx.quadraticCurveTo(67, 82.4 - w, 70, 80 + w); ctx.quadraticCurveTo(73, 77.6 - w, 76, 80 + w); ctx.stroke(); break;
      case "startled":
        glossy(64, 6.8, false); ctx.fillStyle = C.ink; ctx.beginPath(); ctx.ellipse(70, 81.3, 3.4, 4.3, 0, 0, 7); ctx.fill(); break;
      default: dots(); curve(3.6, 59, 78.5, 70, 81, 81, 78.5); // calm
    }
  }

  // Draws the star centred on x, y, `size` wide. o: mood, prev + mix (crossfade), blink, lookX/Y, tremble, rot, alpha.
  function draw(ctx, x, y, size, o) {
    o = o || {};
    var k = size / 140, mix = o.mix == null ? 1 : o.mix, a = o.alpha == null ? 1 : o.alpha;
    ctx.save(); ctx.translate(x, y); if (o.rot) ctx.rotate(o.rot); ctx.scale(k, k); ctx.translate(-70, -70);
    ctx.globalAlpha = a; body(ctx);
    if (mix < 1 && o.prev) { ctx.globalAlpha = a * (1 - mix); face(ctx, o.prev, { tremble: o.tremble }); }
    ctx.globalAlpha = a * mix; face(ctx, o.mood || "calm", o);
    ctx.restore();
  }
  return { draw: draw };
})();
