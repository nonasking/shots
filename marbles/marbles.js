/*
 * 구슬치기: 구슬 여섯 개가 부딪히며 움직이는 그림.
 *
 * 누르면 그 자리에서 구슬이 밀려나고, 구슬을 끌었다 놓으면 끈 쪽으로 튕긴다.
 * 처음 화면에 들어오면 한 구슬이 멈춰 있는 구슬을 친다. 그 뒤로는 모두 자유롭게 부딪힌다.
 *
 * 쓰는 법:
 *   <figure class="marbles">
 *     <canvas tabindex="0" aria-label="…"></canvas>
 *     <figcaption>… <button type="button" class="marbles-toggle">멈추기</button></figcaption>
 *   </figure>
 *   <script src="marbles.js" defer></script>
 *
 * 색은 페이지의 CSS 변수(--paper, --ink, --muted, --accent, --rule)를 따른다.
 * 화면 밖에 있으면 멈추고, 움직임 줄이기 설정이면 멈춘 채로 시작한다.
 */
(function () {
  "use strict";

  var COUNT = 6;     // 구슬 수
  var TRAIL = 1.4;   // 자취가 남는 시간(초)
  var PULSE = 0.45;  // 부딪힌 자리의 고리가 퍼지는 시간(초)

  // ---- 물리 (그리기와 따로 둔다)

  function World(w, h) {
    this.balls = [];
    for (var i = 0; i < COUNT; i++) {
      this.balls.push({ x: 0, y: 0, vx: 0, vy: 0, held: false, keep: null, trail: [] });
    }
    this.events = [];
    this.time = 0;
    this.w = 0;
    this.h = 0;
    this.resize(w, h);
    this.opening();
  }

  World.prototype.resize = function (w, h) {
    var sx = this.w ? w / this.w : 1;
    var sy = this.h ? h / this.h : 1;
    var first = !this.w;
    this.w = w;
    this.h = h;
    this.r = Math.max(7, w / 28);   // 구슬 지름은 상자 폭의 1/14
    this.v0 = w * 0.22;                                  // 속력의 단위(픽셀/초)
    this.k0 = 0.5 * this.balls.length * this.v0 * this.v0; // 평소 운동 에너지(질량 1, 1/2 생략). 구슬 하나의 평소 속력은 0.7 v0쯤
    if (first) return;
    this.balls.forEach(function (b) {
      b.x *= sx; b.y *= sy; b.vx *= sx; b.vy *= sx; b.trail = [];
    });
    this.events = [];
    this.walls();
  };

  // 첫 장면: 가운데 줄의 구슬이 멈춰 있는 구슬을 친다(약 1.2초 뒤).
  // 나머지 넷은 위아래 줄에서 따로 움직여, 그 전에는 가운데 줄에 닿지 않는다.
  World.prototype.opening = function () {
    var w = this.w, h = this.h, r = this.r, v = this.v0, b = this.balls;
    place(b[0], 0.12 * w, 0.50 * h, 1.20 * v, 0);
    place(b[1], 0.55 * w, 0.50 * h + 0.45 * r, 0, 0);
    place(b[2], 0.80 * w, 0.20 * h, -0.60 * v, 0.15 * v);
    place(b[3], 0.30 * w, 0.18 * h, 0.70 * v, -0.20 * v);
    place(b[4], 0.75 * w, 0.82 * h, -0.50 * v, -0.15 * v);
    place(b[5], 0.30 * w, 0.84 * h, 0.55 * v, 0.20 * v);
    for (var i = 6; i < b.length; i++) {
      place(b[i], (0.2 + 0.6 * Math.random()) * w, (Math.random() < 0.5 ? 0.15 : 0.85) * h, (Math.random() - 0.5) * v, 0);
    }
    this.walls();
  };

  function place(b, x, y, vx, vy) {
    b.x = x; b.y = y; b.vx = vx; b.vy = vy; b.held = false; b.trail = [];
  }

  World.prototype.step = function (dt) {
    if (!(dt > 0)) return;
    dt = Math.min(dt, 1 / 20);
    var vmax = 0;
    this.balls.forEach(function (b) {
      var s = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
      if (s > vmax) vmax = s;
    });
    // 한 번에 반지름의 0.3배보다 멀리 가지 않게 잘게 나눈다(빠른 구슬이 서로 뚫고 지나가지 않게)
    var n = Math.min(16, Math.max(1, Math.ceil(vmax * dt / (this.r * 0.3))));
    var h = dt / n;
    for (var k = 0; k < n; k++) {
      this.time += h;
      for (var i = 0; i < this.balls.length; i++) {
        var b = this.balls[i];
        if (!b.held) { b.x += b.vx * h; b.y += b.vy * h; }
      }
      this.walls();
      this.collide();
      this.walls();   // 부딪혀 밀린 구슬이 벽 밖으로 나가지 않게
    }
    this.relax(dt);
    this.record();
  };

  World.prototype.walls = function () {
    var r = this.r, w = this.w, h = this.h;
    this.balls.forEach(function (b) {
      if (b.x < r) { b.x = r; if (b.vx < 0) b.vx = -b.vx; }
      else if (b.x > w - r) { b.x = w - r; if (b.vx > 0) b.vx = -b.vx; }
      if (b.y < r) { b.y = r; if (b.vy < 0) b.vy = -b.vy; }
      else if (b.y > h - r) { b.y = h - r; if (b.vy > 0) b.vy = -b.vy; }
    });
  };

  // 완전 탄성 충돌. 붙잡힌 구슬은 움직이지 않는 벽처럼 받는다.
  World.prototype.collide = function () {
    var bs = this.balls, d0 = 2 * this.r;
    for (var i = 0; i < bs.length; i++) {
      for (var j = i + 1; j < bs.length; j++) {
        var a = bs[i], b = bs[j];
        var dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
        if (d2 >= d0 * d0) continue;
        var ia = a.held ? 0 : 1, ib = b.held ? 0 : 1;
        if (ia + ib === 0) continue;
        var d = Math.sqrt(d2);
        var nx, ny;
        if (d < 1e-6) { nx = 1; ny = 0; } else { nx = dx / d; ny = dy / d; }
        var share = (d0 - d) / (ia + ib);
        a.x -= nx * share * ia; a.y -= ny * share * ia;
        b.x += nx * share * ib; b.y += ny * share * ib;
        var vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (vn >= 0) continue;                          // 이미 멀어지는 중
        var jimp = -2 * vn / (ia + ib);
        a.vx -= jimp * ia * nx; a.vy -= jimp * ia * ny;
        b.vx += jimp * ib * nx; b.vy += jimp * ib * ny;
        if (-vn > this.v0 * 0.15) {
          this.events.push({ x: a.x + nx * this.r, y: a.y + ny * this.r, t: this.time, kind: "hit" });
        }
      }
    }
  };

  // 눌러서 들어간 힘은 몇 초에 걸쳐 빠지고, 줄어든 힘은 천천히 차오른다.
  // 모든 구슬의 속도에 같은 비율을 곱하므로 방향은 바뀌지 않고, 멈춰 있는 구슬은 맞기 전까지 멈춰 있다.
  World.prototype.relax = function (dt) {
    var free = this.balls.filter(function (b) { return !b.held; });
    if (!free.length) return;
    var k = 0;
    free.forEach(function (b) { k += b.vx * b.vx + b.vy * b.vy; });
    var k0 = this.k0 * free.length / this.balls.length;
    if (k < k0 * 1e-4) { this.nudge(free); return; }
    var tau = k > k0 ? 2.5 : 5;
    var kn = k0 + (k - k0) * Math.exp(-dt / tau);
    var s = Math.sqrt(kn / k);
    free.forEach(function (b) { b.vx *= s; b.vy *= s; });
  };

  World.prototype.nudge = function (free) {
    var b = free[Math.floor(Math.random() * free.length)];
    var a = Math.random() * 2 * Math.PI;
    b.vx = Math.cos(a) * this.v0;
    b.vy = Math.sin(a) * this.v0;
  };

  World.prototype.record = function () {
    var t = this.time;
    this.balls.forEach(function (b) {
      b.trail.push({ x: b.x, y: b.y, t: t });
      while (b.trail.length && t - b.trail[0].t > TRAIL) b.trail.shift();
    });
    while (this.events.length && t - this.events[0].t > PULSE) this.events.shift();
  };

  // 빈 곳을 누르면 그 자리에서 밀려난다. 가까운 구슬일수록 세게.
  World.prototype.push = function (x, y) {
    var self = this;
    this.balls.forEach(function (b) {
      if (b.held) return;
      var dx = b.x - x, dy = b.y - y, d = Math.sqrt(dx * dx + dy * dy) || 1;
      var m = self.v0 * 2.4 * Math.exp(-d / (self.w * 0.28));
      b.vx += dx / d * m;
      b.vy += dy / d * m;
    });
    this.events.push({ x: x, y: y, t: this.time, kind: "tap" });
  };

  World.prototype.ballAt = function (x, y, slack) {
    var best = null, bd = Infinity, rr = this.r * (slack || 1.2);
    this.balls.forEach(function (b) {
      var d = Math.sqrt((b.x - x) * (b.x - x) + (b.y - y) * (b.y - y));
      if (d < rr && d < bd) { bd = d; best = b; }
    });
    return best;
  };

  World.prototype.hold = function (b) {
    b.held = true;
    b.keep = { vx: b.vx, vy: b.vy };
    b.vx = 0; b.vy = 0;
  };

  // 끌었다 놓으면 끈 쪽으로 튕긴다. 끌지 않고 놓으면 누른 자리의 반대쪽으로 툭 밀린다.
  World.prototype.release = function (b, sx, sy, px, py) {
    var keep = b.keep || { vx: 0, vy: 0 };
    b.held = false;
    b.keep = null;
    var v = this.v0, len = Math.sqrt(sx * sx + sy * sy);
    if (len > 0) {
      var speed = Math.min(len / (this.w * 0.05) * 0.9 * v, 7 * v);  // 끈 길이가 같으면 구슬 크기와 상관없이 같은 세기
      b.vx = sx / len * speed;
      b.vy = sy / len * speed;
      return;
    }
    var dx = b.x - px, dy = b.y - py, d = Math.sqrt(dx * dx + dy * dy);
    if (d < this.r * 0.25) { dx = keep.vx; dy = keep.vy; d = Math.sqrt(dx * dx + dy * dy); }
    if (d < 1e-6) { var a = Math.random() * 2 * Math.PI; dx = Math.cos(a); dy = Math.sin(a); d = 1; }
    b.vx = keep.vx + dx / d * 1.6 * v;
    b.vy = keep.vy + dy / d * 1.6 * v;
    this.events.push({ x: px, y: py, t: this.time, kind: "tap" });
  };

  World.prototype.cancel = function (b) {
    var keep = b.keep || { vx: 0, vy: 0 };
    b.held = false;
    b.keep = null;
    b.vx = keep.vx;
    b.vy = keep.vy;
  };

  // ---- 그리기

  // 바탕 격자: 한 칸이 구슬 하나. "line"은 격자선, "faint"는 그 절반 농도, "dot"은 꼭짓점만.
  // 색은 --muted에 투명도를 주어, 밝은 화면과 어두운 화면에서 같은 정도로 보이게 한다.
  var GRID = { line: 0.2, faint: 0.1, dot: 0.45 };

  var GRID_COLS = 12;   // 2:1 상자를 12 x 6칸으로. 한 칸이 구슬 지름(w/14)보다 조금 넉넉하다

  function drawGrid(ctx, world, colors, kind) {
    if (!GRID[kind]) return;
    var w = world.w, h = world.h, cell = w / GRID_COLS;
    var cols = GRID_COLS, rows = Math.max(1, Math.round(h / cell));
    ctx.globalAlpha = GRID[kind];
    ctx.strokeStyle = colors.muted;
    ctx.fillStyle = colors.muted;
    ctx.lineWidth = 1;
    if (kind === "dot") {
      for (var i = 1; i < cols; i++) {
        for (var j = 1; j < rows; j++) {
          ctx.beginPath();
          ctx.arc(i * w / cols, j * h / rows, 1.3, 0, 2 * Math.PI);
          ctx.fill();
        }
      }
    } else {
      ctx.beginPath();
      for (var a = 1; a < cols; a++) { var x = Math.round(a * w / cols) + 0.5; ctx.moveTo(x, 0); ctx.lineTo(x, h); }
      for (var b = 1; b < rows; b++) { var y = Math.round(b * h / rows) + 0.5; ctx.moveTo(0, y); ctx.lineTo(w, y); }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function draw(ctx, world, colors, aim, grid) {
    var w = world.w, h = world.h, r = world.r, t = world.time;
    ctx.clearRect(0, 0, w, h);

    drawGrid(ctx, world, colors, grid);

    ctx.globalAlpha = 1;
    ctx.lineWidth = 1;
    ctx.strokeStyle = colors.rule;
    ctx.strokeRect(0.5, 0.5, w - 1, h - 1);

    // 자취: 지나온 길이 옅게 남았다가 사라진다
    ctx.lineCap = "round";
    ctx.strokeStyle = colors.muted;
    world.balls.forEach(function (b) {
      var tr = b.trail;
      for (var i = 1; i < tr.length; i++) {
        var fade = 1 - (t - tr[i].t) / TRAIL;
        if (fade <= 0) continue;
        ctx.globalAlpha = 0.5 * fade;
        ctx.beginPath();
        ctx.moveTo(tr[i - 1].x, tr[i - 1].y);
        ctx.lineTo(tr[i].x, tr[i].y);
        ctx.stroke();
      }
    });

    // 부딪힌 자리, 누른 자리
    ctx.lineWidth = 1.5;
    world.events.forEach(function (e) {
      var p = Math.min(1, Math.max(0, (t - e.t) / PULSE));
      ctx.globalAlpha = 0.75 * (1 - p);
      ctx.strokeStyle = e.kind === "hit" ? colors.accent : colors.muted;
      ctx.beginPath();
      ctx.arc(e.x, e.y, r * (0.15 + 0.75 * p), 0, 2 * Math.PI);
      ctx.stroke();
    });

    // 겨누는 선
    if (aim && (aim.sx || aim.sy)) {
      var ab = aim.ball, ex = ab.x + aim.sx, ey = ab.y + aim.sy;
      ctx.globalAlpha = 0.85;
      ctx.strokeStyle = colors.accent;
      ctx.fillStyle = colors.accent;
      ctx.beginPath();
      ctx.moveTo(ab.x, ab.y);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(ex, ey, 3, 0, 2 * Math.PI);
      ctx.fill();
    }

    // 구슬: 속은 비운다(ㅇ). 원 안에 들어온 자취와 고리는 지워서 바탕이 그대로 비친다.
    // 종이색으로 칠하지 않고 지우는 것이라, 바탕색을 잘못 읽어도 속이 칠해져 보이지 않는다.
    ctx.globalAlpha = 1;
    ctx.save();
    ctx.globalCompositeOperation = "destination-out";
    world.balls.forEach(function (b) {
      ctx.beginPath();
      ctx.arc(b.x, b.y, r - 0.75, 0, 2 * Math.PI);
      ctx.fill();
    });
    ctx.restore();
    ctx.lineWidth = 1.5;
    world.balls.forEach(function (b) {
      ctx.beginPath();
      ctx.arc(b.x, b.y, r - 0.75, 0, 2 * Math.PI);
      ctx.strokeStyle = b.held ? colors.accent : colors.ink;
      ctx.stroke();
    });
  }

  // ---- 페이지에 붙이기

  function mount(fig) {
    var canvas = fig.querySelector("canvas");
    if (!canvas || !canvas.getContext) return;
    var ctx = canvas.getContext("2d");
    var toggle = fig.querySelector(".marbles-toggle");
    var reduce = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    var world = null, colors = {}, aim = null, press = null;
    var visible = false, paused = reduce, last = 0, raf = 0;

    function readColors() {
      var cs = getComputedStyle(fig);
      function v(name, fallback) { return cs.getPropertyValue(name).trim() || fallback; }
      colors = {
        paper: v("--paper", "#fbfaf6"),
        ink: v("--ink", "#211f1c"),
        muted: v("--muted", "#7c766c"),
        accent: v("--accent", "#94402f"),
        rule: v("--rule", "#e6e2d8")
      };
      paint();
    }

    // 격자는 그림 틀의 data-grid 값으로 고른다(none, line, faint, dot).
    function paint() { if (world) draw(ctx, world, colors, aim, fig.getAttribute("data-grid")); }

    // 크기는 그림 틀(figure)의 폭에서 정한다. 캔버스 자신의 크기를 재면, 스타일이 늦게 오거나 빠졌을 때
    // 캔버스를 키울수록 다시 재는 크기도 커져서 끝없이 커진다. 그래서 화면상의 크기도 여기서 직접 정해 둔다.
    canvas.style.display = "block";
    canvas.style.width = "100%";
    canvas.style.maxWidth = "100%";
    canvas.style.height = "auto";
    canvas.style.aspectRatio = "2 / 1";
    var lastW = 0;

    function size() {
      var cw = Math.floor(fig.clientWidth);
      if (!cw || cw === lastW) return;
      lastW = cw;
      var ch = cw / 2;
      var dpr = Math.min(window.devicePixelRatio || 1, 3, 4096 / cw);
      canvas.width = Math.round(cw * dpr);
      canvas.height = Math.round(ch * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!world) world = new World(cw, ch); else world.resize(cw, ch);
      paint();
    }

    function running() { return !!world && visible && !paused; }

    function frame(now) {
      raf = 0;
      if (!running()) return;
      var dt = last ? (now - last) / 1000 : 0;
      last = now;
      world.step(dt);
      paint();
      raf = requestAnimationFrame(frame);
    }

    function start() {
      if (running() && !raf) { last = 0; raf = requestAnimationFrame(frame); }
    }

    // 단추는 글자 대신 기호로 보이고, 읽어 주는 이름(aria-label)과 마우스를 올렸을 때의 풀이는 글자로 둔다.
    // 유니코드 기호(▶, ⏸)는 휴대폰에서 이모지로 바뀌어 그려질 수 있어 SVG로 그린다.
    var english = /^en/i.test(document.documentElement.lang || "");
    var ICON_PAUSE = '<svg viewBox="0 0 16 16" width="1em" height="1em" aria-hidden="true" focusable="false">' +
      '<rect x="3.5" y="2.5" width="3" height="11" rx="0.5" fill="currentColor"/>' +
      '<rect x="9.5" y="2.5" width="3" height="11" rx="0.5" fill="currentColor"/></svg>';
    var ICON_PLAY = '<svg viewBox="0 0 16 16" width="1em" height="1em" aria-hidden="true" focusable="false">' +
      '<path d="M4.5 2.5 L13.5 8 L4.5 13.5 Z" fill="currentColor"/></svg>';
    function syncToggle() {
      if (!toggle) return;
      var label = paused ? (english ? "Play" : "움직이기") : (english ? "Pause" : "멈추기");
      toggle.innerHTML = paused ? ICON_PLAY : ICON_PAUSE;
      toggle.setAttribute("aria-label", label);
      toggle.title = label;
    }

    function wake() {
      if (paused) { paused = false; syncToggle(); }
      start();
      paint();
    }

    function pos(e) {
      var rc = canvas.getBoundingClientRect();
      return {
        x: (e.clientX - rc.left) * (world.w / (rc.width || 1)),
        y: (e.clientY - rc.top) * (world.h / (rc.height || 1))
      };
    }

    canvas.addEventListener("pointerdown", function (e) {
      if (!world || press || (e.pointerType === "mouse" && e.button !== 0)) return;
      var p = pos(e);
      var b = world.ballAt(p.x, p.y, e.pointerType === "mouse" ? 1.15 : 1.6);
      press = { id: e.pointerId, x: p.x, y: p.y, ball: b, moved: 0 };
      if (b) {
        world.hold(b);
        aim = { ball: b, sx: 0, sy: 0 };
        try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
        if (e.pointerType === "mouse") canvas.style.cursor = "grabbing";
      }
      paint();
    });

    canvas.addEventListener("pointermove", function (e) {
      if (!world) return;
      var p = pos(e);
      if (press && press.id === e.pointerId) {
        var dx = p.x - press.x, dy = p.y - press.y;
        press.moved = Math.max(press.moved, Math.sqrt(dx * dx + dy * dy));
        if (aim) { aim.sx = dx; aim.sy = dy; paint(); }
      } else if (!press && e.pointerType === "mouse") {
        canvas.style.cursor = world.ballAt(p.x, p.y, 1.15) ? "grab" : "";
      }
    });

    canvas.addEventListener("pointerup", function (e) {
      if (!press || press.id !== e.pointerId) return;
      var p = pos(e), pr = press;
      press = null;
      if (pr.ball) {
        var sx = p.x - pr.x, sy = p.y - pr.y;
        if (Math.sqrt(sx * sx + sy * sy) < 6) { sx = 0; sy = 0; }
        world.release(pr.ball, sx, sy, pr.x, pr.y);
        aim = null;
        if (e.pointerType === "mouse") canvas.style.cursor = "grab";
      } else if (pr.moved < 8) {
        world.push(p.x, p.y);
      }
      wake();
    });

    canvas.addEventListener("pointercancel", function (e) {
      if (!press || press.id !== e.pointerId) return;
      if (press.ball) world.cancel(press.ball);
      press = null;
      aim = null;
      paint();
    });

    // 구슬 위에서 시작한 손가락은 쪽을 넘기지 않고 구슬을 끈다. 빈 곳에서는 그대로 넘긴다.
    canvas.addEventListener("touchstart", function (e) {
      if (!world || e.touches.length !== 1) return;
      var p = pos(e.touches[0]);
      if (world.ballAt(p.x, p.y, 1.6)) e.preventDefault();
    }, { passive: false });

    canvas.addEventListener("keydown", function (e) {
      if (!world || (e.key !== "Enter" && e.key !== " ")) return;
      e.preventDefault();
      var b = world.balls[Math.floor(Math.random() * world.balls.length)];
      world.push(b.x + (Math.random() - 0.5) * world.r, b.y + (Math.random() - 0.5) * world.r);
      wake();
    });

    if (toggle) {
      toggle.addEventListener("click", function () {
        paused = !paused;
        syncToggle();
        start();
        paint();
      });
    }

    // 격자 단추(눈): 격자 없음(none)과 옅은 격자(faint)를 오간다. 처음에는 격자가 없고 눈을 감고 있다.
    // 누르면 눈을 뜨고 격자가 보인다.
    var gridBtn = fig.querySelector(".marbles-grid");
    var SVG = '<svg viewBox="0 0 16 16" width="1em" height="1em" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">';
    var EYE_OPEN = SVG +
      '<path d="M1.5 8 C3.3 4.6 5.5 3.2 8 3.2 C10.5 3.2 12.7 4.6 14.5 8 C12.7 11.4 10.5 12.8 8 12.8 C5.5 12.8 3.3 11.4 1.5 8 Z"/>' +
      '<circle cx="8" cy="8" r="2.1"/></svg>';
    var EYE_SHUT = SVG +   // 감은 눈: 아래로 휜 눈꺼풀 곡선 하나(뜬 눈과 높이를 맞춰 가운데에)
      '<path d="M1.8 6.6 C4.6 10.2 11.4 10.2 14.2 6.6" stroke-width="1.4"/></svg>';
    function gridOn() { var g = fig.getAttribute("data-grid"); return !!g && g !== "none"; }
    function syncGrid() {
      if (!gridBtn) return;
      var on = gridOn();
      var label = on ? (english ? "Hide grid" : "격자 숨기기") : (english ? "Show grid" : "격자 보이기");
      gridBtn.innerHTML = on ? EYE_OPEN : EYE_SHUT;
      gridBtn.setAttribute("aria-label", label);
      gridBtn.title = label;
    }
    if (gridBtn) {
      if (!fig.hasAttribute("data-grid")) fig.setAttribute("data-grid", "none");
      gridBtn.addEventListener("click", function () {
        fig.setAttribute("data-grid", gridOn() ? "none" : "faint");
        syncGrid();
        paint();
      });
      syncGrid();
    }

    readColors();
    size();
    syncToggle();

    if (window.ResizeObserver) new ResizeObserver(size).observe(fig);
    else window.addEventListener("resize", size);

    if (window.IntersectionObserver) {
      new IntersectionObserver(function (entries) {
        visible = entries[entries.length - 1].isIntersecting;
        start();
      }).observe(canvas);
    } else {
      visible = true;
      start();
    }

    if (window.matchMedia) {
      var dark = window.matchMedia("(prefers-color-scheme: dark)");
      if (dark.addEventListener) dark.addEventListener("change", readColors);
      else if (dark.addListener) dark.addListener(readColors);
    }
    if (window.MutationObserver) {
      new MutationObserver(readColors).observe(document.documentElement, {
        attributes: true, attributeFilter: ["data-theme", "class", "style"]
      });
      new MutationObserver(paint).observe(fig, { attributes: true, attributeFilter: ["data-grid"] });
    }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(paint);
  }

  if (typeof module === "object" && module.exports) {
    module.exports = { World: World };
    return;
  }

  function boot() {
    Array.prototype.forEach.call(document.querySelectorAll("figure.marbles"), mount);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
