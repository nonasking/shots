/*
 * 입방체(立方體): 정육면체의 모서리 열두 개만 그린 선 그림. 보는 사람이 끌어서 돌린다.
 *
 * 처음 모습은 꼭짓점 쪽에서 똑바로 본 모습이다. 육각형에 바퀴살 여섯 개로, 열두 모서리가
 * 모두 같은 길이로 보이고 가까운 꼭짓점과 먼 꼭짓점이 가운데 한 점에 겹친다.
 * 가만히 두면 그대로 있다. 끌면 끄는 쪽으로 돌고, 놓으면 조금 더 돌다가 그 자리에 선다.
 * 다루는 법은 끌기 하나뿐이다. 처음 모습으로 되돌리는 단추나 키는 두지 않았다.
 *
 * 원근 없이 그리고(직교 투영) 선 굵기도 모두 같다. 앞뒤를 알려 주는 단서가 없어서
 * 어느 면이 앞인지는 보는 사람이 정한다.
 *
 * 쓰는 법:
 *   <figure class="cube">
 *     <canvas aria-label="…"></canvas>
 *   </figure>
 *   <script src="cube.js" defer></script>
 *
 * 손가락은 도형 위에서 시작한 것만 돌리고, 도형 밖에서 시작한 것은 쪽을 넘긴다.
 * 선 색은 페이지의 CSS 변수 --ink 를 따른다. 바탕은 칠하지 않는다.
 * 움직임 줄이기 설정이면 놓은 뒤의 관성이 없다.
 */
(function () {
  "use strict";

  var LINE = 1 / 85;      // 선 굵기. 그림 짧은 변에 대한 비
  var FILL = 0.86;        // 가장 넓게 보일 때 그림 짧은 변을 채우는 정도
  var TURN = Math.PI / 2; // 도형 반지름만큼 끌었을 때 도는 각
  var COAST = 0.7;        // 놓은 뒤 관성이 줄어드는 시간(초)

  // ---- 도형 (그리기와 따로 둔다)

  // 꼭짓점 여덟 개와 모서리 열두 개
  var V = [], E = [];
  for (var i = 0; i < 8; i++) V.push([i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1]);
  for (var a = 0; a < 8; a++) {
    for (var b = a + 1; b < 8; b++) {
      var d = (a ^ b);
      if (d === 1 || d === 2 || d === 4) E.push([a, b]);
    }
  }

  // 몸 대각선 (1,1,1) 을 눈 쪽으로 세운 자세. 화면의 오른쪽, 위, 눈 쪽이 차례로 ex, ey, ez
  var S2 = Math.SQRT2, S3 = Math.sqrt(3), S6 = Math.sqrt(6);
  var EX = [-1 / S2, 1 / S2, 0], EY = [-1 / S6, -1 / S6, 2 / S6], EZ = [1 / S3, 1 / S3, 1 / S3];
  function dot(p, q) { return p[0] * q[0] + p[1] * q[1] + p[2] * q[2]; }
  var BASE = V.map(function (p) { return [dot(p, EX), dot(p, EY), dot(p, EZ)]; });

  // 자세는 사원수 [w, x, y, z] 로 든다. [1,0,0,0] 이 처음 모습이다
  function mul(p, q) {   // q 를 먼저, p 를 나중에
    return [
      p[0] * q[0] - p[1] * q[1] - p[2] * q[2] - p[3] * q[3],
      p[0] * q[1] + p[1] * q[0] + p[2] * q[3] - p[3] * q[2],
      p[0] * q[2] - p[1] * q[3] + p[2] * q[0] + p[3] * q[1],
      p[0] * q[3] + p[1] * q[2] - p[2] * q[1] + p[3] * q[0]
    ];
  }
  function unit(q) {
    var n = Math.sqrt(q[0] * q[0] + q[1] * q[1] + q[2] * q[2] + q[3] * q[3]) || 1;
    return [q[0] / n, q[1] / n, q[2] / n, q[3] / n];
  }
  // 화면 위에 누운 축 (ax, ay) 둘레로 theta 만큼
  function about(ax, ay, theta) {
    var s = Math.sin(theta / 2);
    return [Math.cos(theta / 2), ax * s, ay * s, 0];
  }
  // 꼭짓점들의 화면 좌표
  function project(q) {
    var w = q[0], x = q[1], y = q[2], z = q[3];
    var m00 = 1 - 2 * (y * y + z * z), m01 = 2 * (x * y - w * z), m02 = 2 * (x * z + w * y);
    var m10 = 2 * (x * y + w * z), m11 = 1 - 2 * (x * x + z * z), m12 = 2 * (y * z - w * x);
    return BASE.map(function (p) {
      return [m00 * p[0] + m01 * p[1] + m02 * p[2], m10 * p[0] + m11 * p[1] + m12 * p[2]];
    });
  }

  // ---- 그리기와 다루기

  function setup(fig) {
    var canvas = fig.querySelector("canvas");
    if (!canvas || !canvas.getContext) return;
    var ctx = canvas.getContext("2d");
    var reduce = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

    var q = [1, 0, 0, 0];
    var ink = "#211f1c", cw = 0, ch = 0, dpr = 1;
    var raf = 0, last = 0;
    var coasting = false;
    var spin = [0, 0];   // 관성의 각속도. 화면 위 축 방향에 빠르기를 곱한 것
    var drag = null;     // 끄는 중이면 { id, x, y, t }

    function colors() {
      var x = getComputedStyle(fig).getPropertyValue("--ink").trim();
      ink = x || "#211f1c";
    }

    function radius() { return Math.min(cw, ch) * 0.5 * FILL; }

    function resize() {
      var w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      dpr = Math.min(window.devicePixelRatio || 1, 3, 4096 / w);
      cw = w; ch = h;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      draw();
    }

    function draw() {
      if (!cw) return;
      var u = radius() / S3;   // 꼭짓점이 가장 멀리 나갈 때의 거리가 sqrt(3)
      var P = project(q);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cw, ch);
      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.max(1, Math.min(cw, ch) * LINE);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      for (var i = 0; i < E.length; i++) {
        var p = P[E[i][0]], r = P[E[i][1]];
        ctx.moveTo(cw / 2 + p[0] * u, ch / 2 - p[1] * u);
        ctx.lineTo(cw / 2 + r[0] * u, ch / 2 - r[1] * u);
      }
      ctx.stroke();
    }

    // 놓은 뒤의 관성. 줄어들다가 선다
    function frame(now) {
      raf = 0;
      if (!coasting) return;
      var dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      var speed = Math.sqrt(spin[0] * spin[0] + spin[1] * spin[1]);
      if (speed < 0.03) { coasting = false; return; }
      q = unit(mul(about(spin[0] / speed, spin[1] / speed, speed * dt), q));
      var k = Math.exp(-dt / COAST);
      spin[0] *= k; spin[1] *= k;
      draw();
      raf = requestAnimationFrame(frame);
    }

    function point(e) {
      var r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    }
    function onShape(p) {
      var dx = p.x - cw / 2, dy = p.y - ch / 2;
      return dx * dx + dy * dy <= radius() * radius() * 1.1;
    }

    canvas.addEventListener("pointerdown", function (e) {
      if (drag || (e.pointerType === "mouse" && e.button !== 0)) return;
      var p = point(e);
      if (e.pointerType !== "mouse" && !onShape(p)) return;   // 도형 밖에서 시작한 손가락은 쪽을 넘긴다
      coasting = false;
      spin = [0, 0];
      drag = { id: e.pointerId, x: p.x, y: p.y, t: e.timeStamp };
      try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
      canvas.style.cursor = "grabbing";
    });

    canvas.addEventListener("pointermove", function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      var p = point(e), dx = p.x - drag.x, dy = p.y - drag.y;   // dy 는 아래가 양수다
      var len = Math.sqrt(dx * dx + dy * dy);
      if (!len) return;
      var angle = len / radius() * TURN, dt = Math.max(0.008, (e.timeStamp - drag.t) / 1000);
      // 축은 눈 쪽 축 x 끈 방향. 앞에 있는 면이 손가락을 따라온다
      var ax = dy / len, ay = dx / len;
      q = unit(mul(about(ax, ay, angle), q));
      // 놓을 때 쓸 빠르기. 마지막 몇 번의 움직임을 고르게 섞는다
      spin[0] = spin[0] * 0.5 + ax * (angle / dt) * 0.5;
      spin[1] = spin[1] * 0.5 + ay * (angle / dt) * 0.5;
      drag.x = p.x; drag.y = p.y; drag.t = e.timeStamp;
      draw();
    });

    function release(e, cancelled) {
      if (!drag || e.pointerId !== drag.id) return;
      var d = drag;
      drag = null;
      try { canvas.releasePointerCapture(e.pointerId); } catch (err) {}
      canvas.style.cursor = "";
      // 멈췄다가 놓으면 그대로 선다
      if (cancelled || reduce || e.timeStamp - d.t > 90) { spin = [0, 0]; return; }
      coasting = true;
      last = 0;
      if (!raf) raf = requestAnimationFrame(frame);
    }
    canvas.addEventListener("pointerup", function (e) { release(e, false); });
    canvas.addEventListener("pointercancel", function (e) { release(e, true); });

    // 도형 위에서 시작한 손가락은 쪽을 넘기지 않게 한다
    canvas.addEventListener("touchstart", function (e) {
      if (e.touches.length !== 1) return;
      var r = canvas.getBoundingClientRect(), t = e.touches[0];
      if (onShape({ x: t.clientX - r.left, y: t.clientY - r.top })) e.preventDefault();
    }, { passive: false });

    if (window.ResizeObserver) new ResizeObserver(resize).observe(canvas);
    else window.addEventListener("resize", resize);

    if (window.matchMedia) {
      var dark = window.matchMedia("(prefers-color-scheme: dark)");
      var again = function () { colors(); draw(); };
      if (dark.addEventListener) dark.addEventListener("change", again);
      else if (dark.addListener) dark.addListener(again);
    }

    canvas.style.touchAction = "pan-y";
    colors();
    resize();
  }

  function start() {
    var figs = document.querySelectorAll("figure.cube");
    for (var i = 0; i < figs.length; i++) setup(figs[i]);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
