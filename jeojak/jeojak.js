/*
 * 저작: 입을 벌린 둥근 얼굴 하나가 바닥에 앉아 있다. 얼굴을 누르면 입에서
 * 트럼프 카드 한 장이 나와 바닥에 떨어지고, 모서리를 딛고 넘어지기를 되풀이하며
 * 오른쪽으로 굴러 그림 밖으로 나간다. 카드의 무늬는 누를 때마다 바뀐다.
 *
 * 가만히 두면 얼굴과 바닥 줄만 있고 아무것도 움직이지 않는다. 누를 때마다 한 장씩 나오고,
 * 먼저 나온 카드가 구르는 동안 또 눌러도 된다. 빠르게 여러 번 누르면 기다리지 않고 누른 대로
 * 잇달아 나와 서로 겹친다.
 *
 * 카드는 입술에 걸치지 않는다. 입 안에서는 가로로 누운 채 벌어진 입 사이에 들어가는 만큼만 커지고,
 * 제 크기가 되어 입을 벗어난 뒤에야 돌기 시작한다. 입은 카드가 얼굴에서 다 벗어날 때까지 벌린 채로 있는다.
 * 그동안 또 누르면 입을 다시 다물지 않고 벌린 채로 다음 카드를 뱉는다.
 *
 * 흑백이다. 바탕은 희고 얼굴은 속까지 검다. 눈은 흰색으로 뚫려 있다.
 * 카드는 무늬의 색을 바탕으로 가른다. 검은 무늬(스페이드, 클로버)는 흰 카드에 검게,
 * 붉은 무늬(하트, 다이아몬드)는 검은 카드에 희게 그린다. 무늬는 넷 모두 속을 채운다.
 * 무늬는 넷 가운데 바로 앞의 것을 뺀 셋에서 고른다. 그래서 누를 때마다 반드시 바뀐다.
 *
 * 쓰는 법:
 *   <figure class="jeojak">
 *     <canvas aria-label="…"></canvas>
 *   </figure>
 *   <script src="jeojak.js" defer></script>
 *
 * 누르는 곳은 얼굴뿐이다. 키보드로는 그림에 초점을 두고 엔터나 스페이스를 누른다.
 * 검은색은 페이지의 CSS 변수 --ink, 흰색은 --paper 를 따른다. 바탕은 칠하지 않는다.
 * 어두운 화면에서는 어두운 바탕에 밝은 얼굴과 카드가 된다.
 * 움직임 줄이기 설정이면 카드가 구르지 않고 얼굴 앞에 한 장 서 있다가, 누를 때마다 무늬만 바뀐다.
 */
(function () {
  "use strict";

  // ---- 자리와 크기. 길이의 단위는 얼굴의 반지름이다

  var FACE_R = 0.115;     // 얼굴 반지름. 그림 폭에 대한 비
  var FACE_R_H = 0.18;    // 그림이 납작할 때는 높이에 대한 이 비를 넘지 않는다
  var FACE_X = 0.19;      // 얼굴 가운데. 그림 폭에 대한 비
  var GROUND = 0.72;      // 바닥 줄. 그림 높이에 대한 비
  var LINE = 0.0052;      // 선 굵기. 그림 폭에 대한 비

  var THROAT = 0.28;      // 입의 꼭짓점이 얼굴 가운데에서 오른쪽으로 물러난 거리
  var EYE = { x: 0.12, y: -0.56, r: 0.23 };

  var REST = 32, SHUT = 3, WIDE = 43;   // 입이 벌어진 정도. 얼굴 가운데에서 본 입술 끝의 각(도)
  var T_SHUT = 0.08, T_WIDE = 0.19;   // 누른 뒤 다물고, 크게 벌리는 때(초). 카드가 다 나갈 때까지 벌린 채로 있는다
  var T_RELAX = 0.4;      // 카드가 나간 뒤 제자리로 오는 데 걸리는 시간(초)
  var GAP = 0.08;         // 입 안의 카드와 입술 사이에 두는 틈

  var CW = 0.75, CH = 1.05;   // 카드의 폭과 높이(5:7)
  var CR = Math.sqrt(CW * CW + CH * CH) / 2;   // 가운데에서 모서리까지
  var CORNER = 0.085;     // 카드 모서리의 둥글기
  var RIM = 0.35;         // 흰 카드의 테. 선 굵기에 대한 비
  var PIP = 0.5;          // 무늬의 크기

  // ---- 움직임

  var G = 20;             // 떨어지는 빠르기(반지름/초²)
  var OUT_X = 4.4, OUT_Y = -1.7;   // 입에서 나올 때의 빠르기(반지름/초)
  var OUT_SPIN = 3.4;     // 날아가는 동안 도는 빠르기(라디안/초)
  var SPIN_UP = 0.12;     // 입을 벗어난 뒤 그 빠르기에 이르는 시간(초)
  var TOP = 1.8;          // 모서리 위에 곧추섰을 때의 도는 빠르기. 0이면 거기서 선다
  var FALL = 3 * G / (2 * CR);   // 모서리를 딛고 넘어지는 막대의 식: ω² = TOP² + FALL·(1 - 높이/CR)
  var KICK = 9, KICK_FADE = 0.5; // 떨어진 직후에 남아 있는 힘과 그것이 빠지는 시간(초)
  var MAX = 40;           // 한꺼번에 굴러다닐 수 있는 장수

  var SUITS = ["spade", "heart", "diamond", "club"];
  var QUARTER = Math.PI / 2;

  // 카드의 네 귀. 가운데가 원점이고 y 는 아래가 양수다. 왼쪽 위에서 시계 방향으로
  var C = [[-CW / 2, -CH / 2], [CW / 2, -CH / 2], [CW / 2, CH / 2], [-CW / 2, CH / 2]];

  function ease(t) { return t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t); }
  function easeOut(t) { return t < 0 ? 0 : t > 1 ? 1 : 1 - (1 - t) * (1 - t); }
  function lerp(a, b, t) { return a + (b - a) * t; }

  // 지금 바닥을 딛는 귀. 시계 방향으로 구르므로 각이 90도 늘 때마다 앞의 귀로 넘어간다
  function footOf(th) { return ((2 - Math.floor(th / QUARTER)) % 4 + 4) % 4; }
  // 귀 k 가 가운데에서 얼마나 오른쪽, 아래에 있는지
  function reach(k, th) {
    var c = Math.cos(th), s = Math.sin(th);
    return [C[k][0] * c - C[k][1] * s, C[k][0] * s + C[k][1] * c];
  }

  // ---- 한 장의 움직임. 자리는 얼굴 가운데를 x 의 원점, 바닥을 y 의 원점으로 잰다(y 는 아래가 양수)

  // 입 안에서는 가로로 누운 채 입의 한가운데를 따라 곧게 나온다
  function spit(suit) {
    return { suit: suit, inside: true, rolling: false, x: THROAT, y: -1, vx: OUT_X, vy: OUT_Y,
      th: QUARTER, spin: 0, scale: 0, px: 0, kick: 0 };
  }

  // 입 안의 카드가 입술에 닿지 않는 가장 큰 크기. a 는 입이 벌어진 각(라디안), x 는 카드의 가운데
  // 입의 꼭짓점에서 입술 끝으로 가는 두 선 사이에 카드의 뒤쪽 두 귀가 틈을 두고 들어가야 한다
  function fit(x, a) {
    var run = Math.cos(a) - THROAT, rise = Math.sin(a), slope = rise / run;
    var room = slope * (x - THROAT) - GAP * Math.sqrt(run * run + rise * rise) / run;
    return Math.max(0, Math.min(1, room / (CW / 2 + CH / 2 * slope)));
  }
  // 카드가 얼굴에서 다 벗어났는지. 그 전에는 입을 다물지 않는다
  function clear(card) { return !card.inside && card.x - CR > 1 + GAP; }

  // 구르는 카드의 가운데를 딛는 귀에서 다시 잡는다
  function seat(card) {
    var d = reach(footOf(card.th), card.th);
    card.x = card.px - d[0];
    card.y = -d[1];
  }

  function step(card, dt, a) {
    if (card.inside) {
      // 입이 벌어진 만큼, 나온 만큼만 커진다. 제 크기가 되면 입을 벗어나 날아간다
      card.x += OUT_X * dt;
      card.scale = fit(card.x, a);
      if (card.scale >= 1) card.inside = false;
      return;
    }
    if (!card.rolling) {
      card.vy += G * dt;
      card.x += card.vx * dt;
      card.y += card.vy * dt;
      card.spin = Math.min(OUT_SPIN, card.spin + OUT_SPIN / SPIN_UP * dt);
      card.th += card.spin * dt;
      var k = footOf(card.th), d = reach(k, card.th);
      if (card.y + d[1] >= 0) {   // 귀가 바닥에 닿았다. 여기서부터 그 귀를 딛고 구른다
        card.rolling = true;
        card.px = card.x + d[0];
        card.kick = KICK;
        seat(card);
      }
      return;
    }
    var n = Math.floor(card.th / QUARTER), foot = footOf(card.th);
    var height = reach(foot, card.th)[1];
    var w = Math.sqrt(TOP * TOP + FALL * Math.max(0, 1 - height / CR) + card.kick);
    card.th += w * dt;
    card.kick *= Math.exp(-dt / KICK_FADE);
    if (Math.floor(card.th / QUARTER) > n) card.px += (foot % 2 === 0) ? CH : CW;   // 한 변이 바닥에 누웠다. 다음 귀로
    seat(card);
  }

  // ---- 무늬. 가운데가 원점이고 크기가 1인 칸에 그린다

  function heart(ctx) {
    ctx.beginPath();
    ctx.moveTo(0, 0.45);
    ctx.bezierCurveTo(-0.15, 0.3, -0.5, 0.05, -0.5, -0.18);
    ctx.bezierCurveTo(-0.5, -0.36, -0.37, -0.46, -0.25, -0.46);
    ctx.bezierCurveTo(-0.13, -0.46, -0.04, -0.38, 0, -0.27);
    ctx.bezierCurveTo(0.04, -0.38, 0.13, -0.46, 0.25, -0.46);
    ctx.bezierCurveTo(0.37, -0.46, 0.5, -0.36, 0.5, -0.18);
    ctx.bezierCurveTo(0.5, 0.05, 0.15, 0.3, 0, 0.45);
    ctx.closePath();
  }
  function diamond(ctx) {
    ctx.beginPath();
    ctx.moveTo(0, -0.5);
    ctx.quadraticCurveTo(0.15, -0.225, 0.35, 0);
    ctx.quadraticCurveTo(0.15, 0.225, 0, 0.5);
    ctx.quadraticCurveTo(-0.15, 0.225, -0.35, 0);
    ctx.quadraticCurveTo(-0.15, -0.225, 0, -0.5);
    ctx.closePath();
  }
  function stem(ctx, top) {
    ctx.beginPath();
    ctx.moveTo(-0.03, top);
    ctx.quadraticCurveTo(-0.035, 0.38, -0.14, 0.5);
    ctx.lineTo(0.14, 0.5);
    ctx.quadraticCurveTo(0.035, 0.38, 0.03, top);
    ctx.closePath();
  }
  function spade(ctx) {
    ctx.beginPath();
    ctx.moveTo(0, -0.5);
    ctx.bezierCurveTo(0.13, -0.32, 0.48, -0.1, 0.48, 0.13);
    ctx.bezierCurveTo(0.48, 0.28, 0.37, 0.36, 0.26, 0.36);
    ctx.bezierCurveTo(0.15, 0.36, 0.05, 0.3, 0, 0.2);
    ctx.bezierCurveTo(-0.05, 0.3, -0.15, 0.36, -0.26, 0.36);
    ctx.bezierCurveTo(-0.37, 0.36, -0.48, 0.28, -0.48, 0.13);
    ctx.bezierCurveTo(-0.48, -0.1, -0.13, -0.32, 0, -0.5);
    ctx.closePath();
    ctx.fill();
    stem(ctx, 0.1);
    ctx.fill();
  }
  function club(ctx) {
    var leaves = [[0, -0.27], [-0.25, 0.08], [0.25, 0.08]];
    for (var i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(leaves[i][0], leaves[i][1], 0.21, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(0, -0.03, 0.12, 0, Math.PI * 2);
    ctx.fill();
    stem(ctx, 0);
    ctx.fill();
  }

  // ---- 그리기와 다루기

  function setup(fig) {
    var canvas = fig.querySelector("canvas");
    if (!canvas || !canvas.getContext) return;
    var ctx = canvas.getContext("2d");
    var reduce = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

    var ink = "#211f1c", paper = "#fbfaf6";
    var cw = 0, ch = 0, dpr = 1;
    var raf = 0, last = 0, clock = 0;
    var cards = [];
    var due = [];          // 곧 나올 카드. { at, suit }. 누르고 입을 다무는 시간만큼 뒤에 나온다
    var bite = null;       // 입이 움직이는 중이면 { at, from, freed }. freed 는 카드가 다 나간 때
    var lastSuit = -1;

    function colors() {
      var cs = getComputedStyle(fig);
      ink = cs.getPropertyValue("--ink").trim() || "#211f1c";
      paper = cs.getPropertyValue("--paper").trim() || "#fbfaf6";
    }

    function unit() { return Math.min(cw * FACE_R, ch * FACE_R_H); }
    function faceX() { return cw * FACE_X; }
    function groundY() { return ch * GROUND; }
    function lineW() { return Math.max(1.25, cw * LINE); }

    // 입이 벌어진 각(도)
    function mouth() {
      if (!bite) return REST;
      var u = clock - bite.at;
      if (u < T_SHUT) return lerp(bite.from, SHUT, ease(u / T_SHUT));
      if (u < T_WIDE) return lerp(SHUT, WIDE, easeOut((u - T_SHUT) / (T_WIDE - T_SHUT)));
      if (bite.freed === null) return WIDE;
      return lerp(WIDE, REST, ease((clock - bite.freed) / T_RELAX));
    }

    function resize() {
      var w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      dpr = Math.min(window.devicePixelRatio || 1, 3, 4096 / w);
      cw = w; ch = h;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      draw();
    }

    // 귀가 둥근 네모
    function sheet(w, h, r) {
      ctx.beginPath();
      ctx.moveTo(-w / 2 + r, -h / 2);
      ctx.arcTo(w / 2, -h / 2, w / 2, h / 2, r);
      ctx.arcTo(w / 2, h / 2, -w / 2, h / 2, r);
      ctx.arcTo(-w / 2, h / 2, -w / 2, -h / 2, r);
      ctx.arcTo(-w / 2, -h / 2, w / 2, -h / 2, r);
      ctx.closePath();
    }

    function drawCard(card, R, lw) {
      if (card.scale < 0.02) return;
      var w = CW * R, h = CH * R, r = CORNER * R;
      ctx.save();
      ctx.translate(faceX() + card.x * R, groundY() + card.y * R);
      ctx.rotate(card.th);
      ctx.scale(card.scale, card.scale);
      // 검은 무늬는 흰 카드에, 붉은 무늬는 검은 카드에. 무늬가 아니라 카드의 바탕으로 가른다
      var white = card.suit === "spade" || card.suit === "club";
      sheet(w, h, r);
      ctx.fillStyle = ink;
      ctx.fill();
      // 맨 바깥 테두리는 바탕색이다. 흰 바탕에서는 보이지 않고, 얼굴이나 다른 카드와 겹칠 때 둘을 갈라 준다
      ctx.strokeStyle = paper;
      ctx.lineWidth = lw;
      ctx.stroke();
      // 흰 카드는 검은 카드에서 가는 테만 남기고 속을 비운 것이다. 그래서 두 카드의 크기가 같다
      // 테는 카드가 어디까지인지만 알려 주면 되므로 다른 선보다 훨씬 가늘다
      if (white) {
        var d = lw / 2 + Math.max(1, lw * RIM);
        sheet(w - d * 2, h - d * 2, Math.max(0, r - d));
        ctx.fillStyle = paper;
        ctx.fill();
      }

      var p = PIP * R;
      ctx.scale(p, p);
      ctx.fillStyle = white ? ink : paper;
      if (card.suit === "spade") spade(ctx);
      else if (card.suit === "club") club(ctx);
      else {
        if (card.suit === "heart") heart(ctx); else diamond(ctx);
        ctx.fill();
      }
      ctx.restore();
    }

    function draw() {
      if (!cw) return;
      var R = unit(), fx = faceX(), gy = groundY(), lw = lineW();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cw, ch);
      ctx.strokeStyle = ink;
      ctx.lineWidth = lw;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      // 얼굴: 입을 벌린 원을 속까지 칠하고, 눈은 바탕색으로 뚫는다
      var a = mouth() * Math.PI / 180, cy = gy - R;
      ctx.beginPath();
      ctx.moveTo(fx + THROAT * R, cy);
      ctx.lineTo(fx + R * Math.cos(a), cy + R * Math.sin(a));
      ctx.arc(fx, cy, R, a, Math.PI * 2 - a);
      ctx.closePath();
      ctx.fillStyle = ink;
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(fx + EYE.x * R, cy + EYE.y * R, EYE.r * R, 0, Math.PI * 2);
      ctx.fillStyle = paper;
      ctx.fill();

      for (var i = 0; i < cards.length; i++) drawCard(cards[i], R, lw);

      // 바닥은 맨 나중에 긋는다. 카드의 테두리가 바닥 줄을 끊지 않게
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(cw, gy);
      ctx.stroke();
    }

    function busy() { return cards.length > 0 || due.length > 0 || !!bite; }

    // 입의 차례를 넘긴다
    function chew() {
      if (bite && bite.freed !== null && clock - bite.freed >= T_RELAX) bite = null;
      while (due.length && due[0].at <= clock) cards.push(spit(due.shift().suit));
      // 다 벌린 뒤, 나온 카드가 모두 얼굴에서 벗어나면 입을 놓아준다
      if (bite && bite.freed === null && !due.length && clock - bite.at >= T_WIDE) {
        for (var i = 0; i < cards.length; i++) if (!clear(cards[i])) return;
        bite.freed = clock;
      }
    }

    function frame(now) {
      raf = 0;
      var dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      var edge = (cw - faceX()) / unit() + CR + 0.1;   // 이보다 오른쪽이면 그림 밖이다
      // 구르는 빠르기가 한 장면 안에서도 크게 바뀌므로 잘게 나누어 센다
      for (var left = dt; left > 1e-6; left -= 1 / 240) {
        var h = Math.min(left, 1 / 240);
        clock += h;
        chew();
        var a = mouth() * Math.PI / 180;
        for (var i = cards.length - 1; i >= 0; i--) {
          step(cards[i], h, a);
          if (cards[i].x > edge) cards.splice(i, 1);
        }
      }
      draw();
      if (busy()) raf = requestAnimationFrame(frame);
      else last = 0;
    }

    function pick() {
      var i = Math.floor(Math.random() * (lastSuit < 0 ? 4 : 3));
      if (lastSuit >= 0 && i >= lastSuit) i++;
      lastSuit = i;
      return SUITS[i];
    }

    function press() {
      var suit = pick();
      if (reduce) {
        // 구르지 않는다. 얼굴 앞에 한 장을 세워 두고 무늬만 바꾼다
        cards = [{ suit: suit, x: 1.45 + CW / 2, y: -CH / 2, th: 0, scale: 1 }];
        draw();
        return;
      }
      if (cards.length + due.length >= MAX) return;
      // 입 안이나 입가에 카드가 있는 동안에는 다시 다물지 않는다. 벌린 채로 다음 카드를 뱉는다
      if (!bite || bite.freed !== null) bite = { at: clock, from: mouth(), freed: null };
      due.push({ at: clock + T_SHUT, suit: suit });
      if (!raf) raf = requestAnimationFrame(frame);
    }

    function onFace(e) {
      var r = canvas.getBoundingClientRect(), R = unit();
      var dx = e.clientX - r.left - faceX(), dy = e.clientY - r.top - (groundY() - R);
      return dx * dx + dy * dy <= R * R * 1.15;
    }

    canvas.addEventListener("click", function (e) {
      if (onFace(e)) press();
    });
    canvas.addEventListener("pointermove", function (e) {
      if (e.pointerType === "mouse") canvas.style.cursor = onFace(e) ? "pointer" : "default";
    });
    canvas.addEventListener("keydown", function (e) {
      if (e.key !== " " && e.key !== "Enter") return;
      e.preventDefault();
      if (!e.repeat) press();
    });

    if (window.ResizeObserver) new ResizeObserver(resize).observe(canvas);
    else window.addEventListener("resize", resize);

    if (window.matchMedia) {
      var dark = window.matchMedia("(prefers-color-scheme: dark)");
      var again = function () { colors(); draw(); };
      if (dark.addEventListener) dark.addEventListener("change", again);
      else if (dark.addListener) dark.addListener(again);
    }

    canvas.tabIndex = 0;
    canvas.style.cursor = "default";
    canvas.style.touchAction = "pan-y";
    colors();
    resize();
  }

  function start() {
    var figs = document.querySelectorAll("figure.jeojak");
    for (var i = 0; i < figs.length; i++) setup(figs[i]);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
