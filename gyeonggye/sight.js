/*
 * sight/sight (가제): 두 눈에 맺히는 상.
 * 눈은 한 거리에 맞춰져 있고, 그 앞의 대상이 멀어지거나 가까워진다. 대상이 눈이 맞춰진 거리에 오면
 * 두 눈의 상이 겹쳐 하나가 되고, 거기서 벗어나면 왼눈의 상과 오른눈의 상 둘로 갈라진다.
 * 갈라진 상은 저마다 절반의 진하기이고, 겹친 자리에서만 온전히 진해진다.
 * 처음에는 두 상이 조금 겹쳐 있다. 눈이 맞춰진 곳보다 대상이 조금 멀리 있는 것이고, 조금만 당기면 하나가 된다.
 * 끝까지 당긴 곳이 바로 하나가 되는 곳이다. 그보다 가까이는 오지 않는다.
 * 나무의 오른쪽 가운데 틈 하나만 붉다. 불티가 그만큼만 남아 있다. 이것만은 상이 갈라져도 옅어지지 않는다.
 *
 * 틀은 두 원이다. 원 하나가 한 눈의 시야고, 가운데에서 겹친 곳이 두 눈이 함께 보는 자리다.
 * 왼눈의 상은 왼쪽 원 안에서만, 오른눈의 상은 오른쪽 원 안에서만 보인다.
 *
 * 장면은 넷이고 옆으로 넘긴다. 넷째에서 더 넘기면 첫째로 돌아오고 거꾸로도 같다.
 *   1  두 눈이 모두 사람을 본다
 *   2  왼눈은 사람을, 오른눈은 나무를 본다
 *   3  2와 같되 오른눈 앞에 렌즈가 끼워져 있는 것이 보인다. 렌즈는 오른쪽 원에 꼭 포개져 있고
 *      위에 손잡이가 있다. 손잡이를 잡아 위로 뽑으면 1이 되고, 다시 끼우면 2로 돌아온다
 *   4  두 눈이 모두 나무를 본다
 *
 * 사람은 공중화장실 표지의 남자고, 나무는 숯이 된 통나무 한 토막이다. 둘 다 먹색 한 가지로 칠한 납작한 면이다(破鏡의 그림체).
 *
 * 쓰는 법:
 *   <figure class="sight">
 *     <canvas aria-label="…"></canvas>
 *   </figure>
 *   <script src="sight.js" defer></script>
 *
 * 다루는 법: 두 손가락을 벌리면 다가오고 오므리면 멀어진다(트랙패드에서도 같다). 마우스로는 위아래로 끈다
 * (아래로 끌면 다가온다). 손가락 하나로 위아래로 끄는 것은 쪽을 넘기게 둔다.
 * 옆으로 쓸면 장면이 넘어간다. 3에서는 렌즈의 손잡이를 위로 끌어 뽑는다. 뽑힌 렌즈는 위로 사라지고
 * 손잡이가 있던 자리에 점선 자국이 남는다. 자국을 아래로 끌어내리면 렌즈가 위에서 내려와 다시 끼워진다.
 * 키보드: 좌우 화살표는 장면, 위아래 화살표는 거리, 3에서 엔터나 스페이스는 렌즈를 뽑고 끼운다.
 * 선의 색은 페이지의 CSS 변수 --ink 를 따르고 바탕은 칠하지 않는다.
 * 움직임 줄이기 설정이면 장면과 렌즈가 미끄러지지 않고 바로 바뀐다.
 */
(function () {
  "use strict";

  // ---- 그림의 칸. 아래의 길이는 모두 이 칸의 단위다

  var W = 1400, H = 1200;
  var U = 1060;                     // 시야의 높이. 대상의 크기를 재는 단위다
  var FIELD_TOP = 90;               // 시야의 꼭대기. 그 위의 여백은 렌즈의 손잡이가 나올 자리다
  var R = U / 2;                    // 한 눈의 시야(원)의 반지름
  // 원의 중심이 한가운데에서 벗어난 거리. 사람의 시야는 두 눈을 합쳐 가로 200도쯤이고 그 가운데 120도쯤을
  // 두 눈이 함께 본다. 겹친 폭이 전체의 0.6이 되는 값이 0.25다. 두 원을 합친 폭은 높이의 1.25배가 된다
  var C = 0.25 * R;
  var CX = W / 2, CY = FIELD_TOP + R;
  var HORIZON = FIELD_TOP + 0.45 * U;   // 눈높이. 대상의 눈도 이 높이에 있어서, 거리가 바뀌어도 머리는 제자리고 발이 오르내린다

  // ---- 거리. 대상이 화면에서 차지하는 키로 센다(가까울수록 크다. 키는 거리에 반비례한다)

  var GAP = 0.082 * U;  // 처음에 두 상이 벌어진 거리. 두 상이 조금 겹쳐 보일 만큼이다
  // 두 상이 벌어진 거리 = SPREAD x (SIZE.one - 키). 눈이 맞춰진 거리보다 멀면 왼눈의 상이 왼쪽에 온다.
  // 더 가까이는 오지 않는다(가장 가까운 곳이 눈이 맞춰진 거리다). 그래서 두 상이 서로를 지나쳐 엇갈리는 일은 없다
  var SPREAD = 1.2;
  var START = 0.48 * U; // 처음의 키. 스케치의 크기다
  var SIZE = {
    far: 0.1 * U,               // 가장 멀 때
    start: START,               // 처음
    one: START + GAP / SPREAD,  // 눈이 맞춰진 거리. 여기서 두 상이 하나로 겹친다. 처음보다 조금 가까운 곳이다
    near: 0                     // 가장 가까울 때. 두 상이 하나로 겹치는 곳에서 멈춘다(아래에서 넣는다)
  };
  SIZE.near = SIZE.one;
  // 두 눈은 대상을 조금 다른 쪽에서 본다. 눈이 맞춰진 거리에서 한 눈이 옆으로 돌아간 각이고, 가까울수록 커진다
  var PHI = 14 * Math.PI / 180;
  var GHOST = 0.5;      // 한 눈의 상의 진하기. 둘이 겹치면 1이 된다

  // ---- 장면. [왼눈이 보는 것, 오른눈이 보는 것]

  var SCENES = [["person", "person"], ["person", "tree"], ["person", "tree"], ["tree", "tree"]];
  var LENS = 2;         // 렌즈가 보이는 장면(셋째)
  var SPAN = 2 * R;     // 한 눈의 시야의 폭. 장면이 넘어갈 때 이만큼 미끄러진다

  // ---- 선

  var FRAME = 2.4;      // 시야의 테두리 굵기
  var FRAME_INK = 0.32; // 테두리의 진하기
  var LENS_INK = 0.62;  // 렌즈 테두리의 진하기. 시야의 테두리에 꼭 포개져 그 선이 진해진다
  var MARK_INK = 0.42;  // 빈 손잡이 자리(점선)의 진하기

  // ---- 렌즈(셋째 장면에서 오른눈 앞에 끼워진 것). 원의 자리와 반지름으로 적는다

  var HOME = { x: CX + C, y: CY, r: R };              // 끼워진 자리: 오른눈의 시야에 꼭 포개진다
  var OUT = { x: CX + C, y: CY - 2 * R, r: R };       // 위로 다 뽑힌 자리. 렌즈의 아랫변이 시야의 꼭대기에 닿아 있다
  var TAB = { w: 120, h: 64, round: 14 };             // 손잡이. 렌즈의 꼭대기에 난다
  var LET_GO = 0.22;    // 길의 이만큼 뽑거나 내리고 놓으면 마저 간다
  var TAB_REACH = 70;   // 손잡이를 잡는 범위

  // ---- 넘기기

  var TURN = 0.2;       // 폭의 이만큼 쓸고 놓으면 넘어간다
  var FLICK = 0.45;     // 이보다 빨리(폭/초) 쓸면 조금만 쓸어도 넘어간다
  var EASE = 13;        // 미끄러지는 빠르기(1/초)
  var SLOP = 7;         // 손가락이 이만큼(CSS px) 움직여야 쓸기인지 끌기인지 정한다

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  // ---- 그림체. 破鏡을 따른다: 먹색 한 가지로 칠한 납작한 면, 음영 없음, 둥근 끝, 곧고 각진 금

  // ---- 사람. 공중화장실 표지의 남자: 떨어진 동그란 머리, 넓고 둥근 어깨, 몸 옆에 곧게 내린 팔, 곧은 두 다리
  // 좌표는 키를 1로 본 것이고 눈높이(머리의 한가운데)가 0, 아래가 양수다. 가로는 한가운데에서 잰 거리다.
  // 표지는 납작한 그림이라 두 눈에 똑같이 보인다. 그래서 두 상이 겹치면 꼭 하나가 된다
  var HEAD = 0.07, FOOT = 0.935;
  var MAN = {
    top: 0.1,                 // 어깨의 윗변
    shoulder: 0.16,           // 어깨의 반폭. 팔의 바깥 변이기도 하다
    yoke: 0.24, round: 0.05,  // 어깨 덩이의 아랫변과 모서리의 둥글기
    arm: 0.055, hand: 0.515,  // 팔의 굵기와 손끝의 높이
    torso: 0.08, hip: 0.525,  // 몸통의 반폭과 아랫변. 팔과 몸 사이의 틈은 shoulder - arm - torso 다
    gap: 0.015                // 다리 사이 틈의 반폭. 다리의 바깥 변은 몸통의 변과 같다
  };

  // 모서리가 둥근 네모. 한 길에 여러 개를 이어 넣을 수 있게 늘 같은 방향으로 돈다
  function bar(c, x0, y0, x1, y1, r) {
    r = Math.min(r, (x1 - x0) / 2, (y1 - y0) / 2);
    c.moveTo(x0 + r, y0);
    c.arcTo(x1, y0, x1, y1, r); c.arcTo(x1, y1, x0, y1, r); c.arcTo(x0, y1, x0, y0, r); c.arcTo(x0, y0, x1, y0, r);
    c.closePath();
  }

  function person(c, x, size) {
    var m = MAN, i;
    function X(u) { return x + u * size; }
    function Y(v) { return HORIZON + v * size; }
    c.beginPath();
    c.moveTo(x + HEAD * size, HORIZON);
    c.arc(x, HORIZON, HEAD * size, 0, Math.PI * 2);
    bar(c, X(-m.shoulder), Y(m.top), X(m.shoulder), Y(m.yoke), m.round * size);
    bar(c, X(-m.torso), Y(m.top), X(m.torso), Y(m.hip), 0.02 * size);
    for (i = -1; i <= 1; i += 2) {
      bar(c, X(i < 0 ? -m.shoulder : m.shoulder - m.arm), Y(m.top + m.round), X(i < 0 ? -m.shoulder + m.arm : m.shoulder), Y(m.hand), m.arm / 2 * size);
      bar(c, X(i < 0 ? -m.torso : m.gap), Y(m.hip - 0.09), X(i < 0 ? -m.gap : m.torso), Y(FOOT), (m.torso - m.gap) / 2 * size);
    }
    c.fill();
  }

  // ---- 나무. 숯이 된 통나무 한 토막이 사람 키만 하게 서 있다
  // 먹색으로 칠한 토막에서 결을 따라 터진 틈을 파낸다. 틈은 두 끝이 뾰족하고 곧다.
  // 둥근 토막이라서 두 눈이 겉을 조금씩 다르게 돌려 본다. 틈은 토막을 한 바퀴 두른 자리에 적어 두고,
  // 눈마다 돌아간 만큼 돌려서 앞에 온 것만 그린다. 가장자리로 갈수록 좁게 눌려 보인다

  var LOG_R = 0.1;      // 토막의 반지름
  var CROWN = -HEAD;    // 꼭대기. 사람의 정수리와 같은 높이
  var LOOK = 0.35;      // 눈이 맞춰진 거리에서 발치를 내려다보는 정도. 밑동의 둥근 테가 이만큼 처진다
  var EMBER = "#e0182d"; // 불티의 색. 「破鏡」의 붉은 실과 같은 색이다. 그림에서 먹색이 아닌 것은 이것 하나다
  var LOG_TURN = 0.4;   // 토막이 눈마다 돌아가 보이는 정도. PHI 에 대한 비

  function mulberry(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  // 겉에 난 것들. th 는 토막을 두른 자리(라디안), t 는 꼭대기에서 밑동까지의 자리(0~1)다
  var LOG = (function () {
    var rnd = mulberry(20261231), TAU = Math.PI * 2, i, t, len;
    function between(a, b) { return a + (b - a) * rnd(); }
    // 결을 따라 터진 틈. 줄마다 길고 짧은 틈이 이어지고, 옆줄과는 벽돌처럼 엇갈린다. 더러는 토막의 끝을 뚫고 나간다
    var slits = [], LANES = 11;
    for (i = 0; i < LANES; i++) {
      t = between(-0.12, 0.08);
      while (t < 1) {
        len = rnd() < 0.3 ? between(0.3, 0.5) : between(0.08, 0.22);
        if (rnd() < 0.7) slits.push({ th: (i + between(-0.25, 0.25)) / LANES * TAU, t0: t, t1: t + len, wide: between(0.07, 0.11) + len * 0.2, peak: (2 + Math.floor(rnd() * 5)) / 8, lean: between(-0.05, 0.05) });
        t += len + between(0.05, 0.14);
      }
    }
    // 부러진 꼭대기의 높낮이. 토막을 두른 자리마다 하나씩이고 그 사이는 곧게 잇는다
    var jag = [];
    for (i = 0; i < 18; i++) jag.push(between(0, 0.03) + (rnd() < 0.2 ? 0.02 : 0));
    // 밑동도 매끈하게 잘린 끝이 아니라 부러진 끝이다. 높낮이는 꼭대기와 따로 정한다
    var foot = [];
    for (i = 0; i < 18; i++) foot.push(between(0, 0.03) + (rnd() < 0.2 ? 0.02 : 0));
    // 불티가 남은 틈 하나. 앞에서 볼 때 오른쪽에 있고 높이의 한가운데에 가장 가까운 틈이다
    var ember = -1, best = 1;
    for (i = 0; i < slits.length; i++) {
      var th = slits[i].th % TAU, mid = Math.abs((slits[i].t0 + slits[i].t1) / 2 - 0.5);
      if (Math.sin(th) > 0.4 && Math.cos(th) > 0.5 && mid < best) { best = mid; ember = i; }
    }
    return { slits: slits, jag: jag, foot: foot, ember: ember };
  })();

  // 토막은 반듯한 기둥이 아니다. 높이에 따라, 두른 자리에 따라 굵기가 조금씩 다르다
  function girth(ths, t) {
    return 1 + 0.045 * Math.sin(3.1 * t + 0.7) + 0.025 * Math.sin(8.3 * t + 2.1) + 0.05 * Math.sin(2 * ths + 4 * t) + 0.03 * Math.sin(3 * ths - 7 * t + 1);
  }
  function jag(ths, ends) {
    var n = ends.length, v = ((ths / (Math.PI * 2)) % 1 + 1) % 1 * n, i = Math.floor(v), f = v - i;
    return ends[i % n] * (1 - f) + ends[(i + 1) % n] * f;
  }
  function wrap(a) { a = a % (Math.PI * 2); return a > Math.PI ? a - Math.PI * 2 : a < -Math.PI ? a + Math.PI * 2 : a; }

  // glow 가 참이면 나무는 그리지 않고 불티가 남은 틈만 붉게 그린다
  function tree(c, x, size, eye, k, glow) {
    var turn = LOG_TURN * PHI * size / SIZE.one * -eye;   // 이 눈에 토막이 돌아가 보이는 각
    var y0 = HORIZON + CROWN * size, tall = (FOOT - CROWN) * size;
    var look = LOOK * size / SIZE.one;
    var HALF = Math.PI / 2, fine = 1 / k;             // 틈이 화면에서 이보다 좁아지면 폭 대신 진하기를 줄인다
    function rad(th, t) { return LOG_R * size * girth(th - turn, t); }
    function X(th, t) { return x + rad(th, t) * Math.sin(th); }
    // 눈높이보다 아래의 둥근 테는 앞이 처지고, 위의 테는 앞이 들린다
    function Y(th, t) { return y0 + t * tall + look * LOG_R * size * (CROWN + t * (FOOT - CROWN)) / FOOT * Math.cos(th); }
    var i, j, th, t, s, n, h, w, a;

    c.save();
    c.beginPath();
    for (j = 0; j <= 90; j++) { th = -HALF + Math.PI * j / 90; n = Y(th, 0) + jag(th - turn, LOG.jag) * size; if (j) c.lineTo(X(th, 0), n); else c.moveTo(X(th, 0), n); }
    for (j = 1; j <= 24; j++) c.lineTo(X(HALF, j / 24), Y(HALF, j / 24));
    for (j = 0; j <= 90; j++) { th = HALF - Math.PI * j / 90; c.lineTo(X(th, 1), Y(th, 1) - jag(th - turn, LOG.foot) * size); }   // 밑동은 바닥에서 위로 패인다
    for (j = 23; j >= 1; j--) c.lineTo(X(-HALF, j / 24), Y(-HALF, j / 24));
    c.closePath();
    if (!glow) c.fill();
    c.clip();
    if (!glow) c.globalCompositeOperation = "destination-out";
    for (i = glow ? LOG.ember : 0; i < LOG.slits.length; i++) {
      var q = LOG.slits[i], L = [], Rt = [];
      // 불티가 남은 틈은 눈을 따라 돌지 않는다. 두 눈의 상에서 같은 자리에 있어야 두 상이 겹칠 때 불티도 하나가 된다
      th = wrap(i === LOG.ember ? q.th : q.th + turn);
      if (Math.cos(th) < 0.12) continue;
      w = LOG_R * size * q.wide * Math.cos(th);       // 화면에서 가장 벌어진 폭
      a = 1;
      if (i === LOG.ember) w = Math.max(w, 1.5 * fine);   // 불티는 멀어져도 옅어지지 않는다
      else if (w < fine) { a = Math.sqrt(w / fine); w = fine; }
      w = w / (LOG_R * size * Math.cos(th));
      for (j = 0; j <= 8; j++) {
        s = j / 8; t = q.t0 + (q.t1 - q.t0) * s;
        if (t < -0.08 || t > 1.02) continue;
        n = th + q.lean * (s - 0.5);
        h = w / 2 * (s < q.peak ? s / q.peak : (1 - s) / (1 - q.peak));
        L.push(X(n - h, t), Y(n, t)); Rt.push(X(n + h, t), Y(n, t));
      }
      if (L.length < 4) continue;
      c.beginPath();
      c.moveTo(L[0], L[1]);
      for (j = 2; j < L.length; j += 2) c.lineTo(L[j], L[j + 1]);
      for (j = Rt.length - 2; j >= 0; j -= 2) c.lineTo(Rt[j], Rt[j + 1]);
      c.closePath();
      if (glow) {                                     // 불티만 그리는 때: 그 틈을 붉게 채운다
        c.fillStyle = EMBER;
        c.fill();
        break;
      }
      c.globalAlpha = i === LOG.ember ? 1 : a;
      c.fill();
    }
    c.restore();
  }

  var DRAW = { person: function (c, x, size, eye, k, glow) { if (!glow) person(c, x, size, eye); }, tree: tree };

  function setup(fig) {
    var canvas = fig.querySelector("canvas");
    if (!canvas || !canvas.getContext) return;
    var ctx = canvas.getContext("2d");
    var eyes = [document.createElement("canvas"), document.createElement("canvas")];   // 왼눈의 상, 오른눈의 상
    var ectx = [eyes[0].getContext("2d"), eyes[1].getContext("2d")];
    var reduce = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

    var cw = 0, ch = 0, dpr = 1, ink = "#211f1c";

    // 지금의 모습
    var scene = 0;          // 장면(0~3)
    var slide = 0;          // 넘어가는 중인 정도. 1이면 다음 장면, -1이면 앞 장면에 닿은 것이다
    var size = SIZE.start;  // 대상의 키
    var lens = { x: HOME.x, y: HOME.y, r: HOME.r };   // 렌즈가 지금 있는 자리
    var removed = false;    // 렌즈가 뽑혀 있는가
    var slideTo = null;     // 장면이 미끄러져 가는 곳
    var lensTo = null;      // 렌즈가 미끄러져 가는 곳 { x, y, r, removed(닿은 뒤의 값) }
    var raf = 0, last = 0;

    function colors() {
      ink = getComputedStyle(fig).getPropertyValue("--ink").trim() || "#211f1c";
    }

    function resize() {
      var r = canvas.getBoundingClientRect(), w = r.width, h = r.height;
      if (!w || !h) return;
      dpr = Math.min(window.devicePixelRatio || 1, 3, 4096 / w);
      cw = w; ch = h;
      canvas.width = eyes[0].width = eyes[1].width = Math.round(w * dpr);
      canvas.height = eyes[0].height = eyes[1].height = Math.round(h * dpr);
      draw();
    }

    function sep(s) { return SPREAD * (SIZE.one - s); }

    function circle(c, o) { c.moveTo(o.x + o.r, o.y); c.arc(o.x, o.y, o.r, 0, Math.PI * 2); }
    function field(eye) { return { x: CX + eye * C, y: CY, r: R }; }

    // 손잡이의 테두리. 렌즈에 붙은 쪽은 열려 있다
    function tabPath(c, o) {
      var hw = TAB.w / 2;
      var yb = o.y - Math.sqrt(Math.max(0, o.r * o.r - hw * hw)), yt = o.y - o.r - TAB.h;
      c.moveTo(o.x - hw, yb);
      c.arcTo(o.x - hw, yt, o.x, yt, TAB.round);
      c.arcTo(o.x + hw, yt, o.x + hw, yb, TAB.round);
      c.lineTo(o.x + hw, yb);
    }
    function tabAt(o) { return { x: o.x, y: o.y - o.r - TAB.h / 2 }; }

    // 한 장면에서 한 눈이 보는 것
    function drawScene(c, eye, index, dx, glow) {
      var kind = SCENES[index][eye < 0 ? 0 : 1];
      var x = CX + eye * sep(size) / 2 + dx;
      var k = cw / W;
      if (index !== LENS || eye < 0) { DRAW[kind](c, x, size, eye, k, glow); return; }
      // 셋째 장면의 오른눈: 렌즈에 덮인 곳에는 나무가, 렌즈가 비킨 곳에는 사람이 보인다
      var f = field(1), d = Math.sqrt((lens.x - f.x) * (lens.x - f.x) + (lens.y - f.y) * (lens.y - f.y));
      if (d + f.r <= lens.r + 0.01) { tree(c, x, size, eye, k, glow); return; }    // 시야를 다 덮었다
      if (d >= f.r + lens.r) { if (!glow) person(c, x, size, eye); return; }     // 시야에서 다 비켰다
      c.save(); c.beginPath(); circle(c, lens); c.clip();
      tree(c, x, size, eye, k, glow);
      c.restore();
      if (glow) return;
      c.save(); c.beginPath(); c.rect(0, 0, W, H); circle(c, lens); c.clip("evenodd");
      person(c, x, size, eye);
      c.restore();
    }

    // 셋째 장면이 보이는 정도. 넘어가는 동안 렌즈의 테두리가 이만큼 진하다
    function lensShown() {
      var n = SCENES.length;
      if (scene === LENS) return 1 - Math.abs(slide);
      if (slide > 0 && (scene + 1) % n === LENS) return slide;
      if (slide < 0 && (scene + n - 1) % n === LENS) return -slide;
      return 0;
    }

    // 두 눈의 상을 제 캔버스에 그린다. glow 가 참이면 불티만 그린다
    function paint(glow) {
      var k = cw / W, n = SCENES.length, e, c;
      for (e = 0; e < 2; e++) {
        c = ectx[e];
        var eye = e ? 1 : -1;
        c.setTransform(dpr * k, 0, 0, dpr * k, 0, 0);
        c.clearRect(0, 0, W, H);
        c.save();
        c.beginPath(); circle(c, field(eye)); c.clip();
        c.strokeStyle = ink; c.fillStyle = ink; c.lineCap = "round"; c.lineJoin = "round";
        drawScene(c, eye, scene, -slide * SPAN, glow);
        if (slide > 0) drawScene(c, eye, (scene + 1) % n, (1 - slide) * SPAN, glow);
        if (slide < 0) drawScene(c, eye, (scene + n - 1) % n, (-1 - slide) * SPAN, glow);
        c.restore();
      }
    }

    function draw() {
      if (!cw) return;
      var k = cw / W;
      paint(false);

      ctx.setTransform(dpr * k, 0, 0, dpr * k, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.strokeStyle = ink; ctx.lineCap = "round"; ctx.lineJoin = "round";
      ctx.lineWidth = Math.max(1 / k, FRAME);
      // 두 눈의 시야
      ctx.globalAlpha = FRAME_INK;
      ctx.beginPath(); circle(ctx, field(-1)); circle(ctx, field(1));
      ctx.stroke();
      // 렌즈와 손잡이
      var shown = lensShown();
      if (shown > 0) {
        // 위로 빠져나가는 렌즈는 끝에서 옅어지고, 손잡이가 있던 자리에 점선 자국이 그만큼 나타난다
        var gone = clamp(((HOME.y - lens.y) / (2 * R) - 0.7) / 0.3, 0, 1);
        if (gone < 1) {
          ctx.globalAlpha = LENS_INK * shown * (1 - gone);
          ctx.beginPath(); circle(ctx, lens); tabPath(ctx, lens);
          ctx.stroke();
        }
        if (gone > 0) {
          ctx.globalAlpha = MARK_INK * shown * gone;
          ctx.setLineDash([9, 9]);
          ctx.beginPath(); tabPath(ctx, HOME);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }
      // 두 눈의 상을 더한다. 겹친 곳만 온전히 진하다
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = GHOST;
      ctx.drawImage(eyes[0], 0, 0);
      ctx.drawImage(eyes[1], 0, 0);
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
      // 불티는 절반으로 옅어지지 않는다. 어느 눈의 상에서든 온전한 붉은색으로, 다른 것들의 위에 얹는다
      paint(true);
      ctx.drawImage(eyes[0], 0, 0);
      ctx.drawImage(eyes[1], 0, 0);
    }

    // ---- 움직임

    function settle() {
      var n = SCENES.length;
      if (slideTo === 1) scene = (scene + 1) % n;
      else if (slideTo === -1) scene = (scene + n - 1) % n;
      slide = 0; slideTo = null;
    }
    function land() {
      lens.x = lensTo.x; lens.y = lensTo.y; lens.r = lensTo.r;
      removed = lensTo.removed;
      lensTo = null;
    }

    function tick(now) {
      raf = 0;
      var dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60, busy = false;
      last = now;
      var f = 1 - Math.exp(-dt * EASE);
      if (slideTo !== null) {
        slide += (slideTo - slide) * f;
        if (Math.abs(slideTo - slide) < 0.004) settle(); else busy = true;
      }
      if (lensTo) {
        var g = 1 - Math.exp(-dt * EASE * 0.75);
        lens.x += (lensTo.x - lens.x) * g; lens.y += (lensTo.y - lens.y) * g; lens.r += (lensTo.r - lens.r) * g;
        if (Math.abs(lensTo.x - lens.x) + Math.abs(lensTo.y - lens.y) + Math.abs(lensTo.r - lens.r) < 1.5) land(); else busy = true;
      }
      draw();
      if (busy) raf = requestAnimationFrame(tick); else last = 0;
    }
    function run() {
      if (reduce) {
        if (slideTo !== null) settle();
        if (lensTo) land();
        draw();
        return;
      }
      if (!raf) { last = 0; raf = requestAnimationFrame(tick); }
    }

    function turn(dir) {            // 장면을 넘긴다: 1이면 다음, -1이면 앞
      if (slideTo !== null) settle();
      slideTo = dir;
      run();
    }
    function zoom(next) { size = clamp(next, SIZE.far, SIZE.near); draw(); }
    function send(to, gone) {       // 렌즈를 보낸다. gone 은 닿은 뒤에 뽑힌 것으로 칠지
      lensTo = { x: to.x, y: to.y, r: to.r, removed: gone };
      run();
    }
    function lensOut() { send(OUT, true); }
    function lensIn() { removed = false; send(HOME, false); }

    // ---- 손

    function unit(e) {
      var r = canvas.getBoundingClientRect(), k = W / r.width;
      return { x: (e.clientX - r.left) * k, y: (e.clientY - r.top) * k, k: k };
    }
    function near(p, t, extra) {
      var reach = Math.max(TAB_REACH, 26 * p.k);
      return Math.abs(p.x - t.x) <= reach + extra && Math.abs(p.y - t.y) <= reach;
    }
    // 누른 자리에서 렌즈를 어떻게 잡게 되는가: pull(끼워진 렌즈의 손잡이를 뽑는다), push(빈 손잡이 자리를 끌어내린다)
    function grip(p) {
      if (scene !== LENS || slide !== 0 || lensTo || !near(p, tabAt(HOME), 30)) return "";
      return removed ? "push" : "pull";
    }

    var touches = {}, count = 0;
    var drag = null;    // { id, mode, x, y(누른 자리), slide, size(누를 때의 값), t, vx(쓸던 빠르기), moved }
    var pinch = null;   // { gap, size }

    function gap() {
      var ids = Object.keys(touches);
      if (ids.length < 2) return 0;
      var a = touches[ids[0]], b = touches[ids[1]];
      return Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y));
    }
    function drop() {               // 하던 끌기를 그만둔다. 넘기던 장면과 잡고 있던 렌즈는 제자리로 돌아간다
      if (!drag) return;
      if (drag.mode === "swipe") { slideTo = 0; run(); }
      if (drag.mode === "pull") send(HOME, false);
      if (drag.mode === "push") send(OUT, true);
      drag = null;
    }

    canvas.addEventListener("pointerdown", function (e) {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      var p = unit(e);
      touches[e.pointerId] = { x: e.clientX, y: e.clientY };
      count++;
      try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
      if (count === 2) {            // 두 손가락: 벌리고 오므려 거리를 바꾼다
        drop();
        pinch = { gap: gap() || 1, size: size };
        return;
      }
      if (count > 2 || drag) return;
      var held = grip(p), grabbed = slideTo !== null;
      if (grabbed) slideTo = null;  // 미끄러지던 장면을 손으로 붙든다
      drag = { id: e.pointerId, touch: e.pointerType === "touch", mode: held || (grabbed ? "swipe" : ""), x: p.x, y: p.y, cx: e.clientX, cy: e.clientY, slide: slide, size: size, t: e.timeStamp, vx: 0, moved: false };
      if (held) canvas.style.cursor = "grabbing";
    });

    canvas.addEventListener("pointermove", function (e) {
      if (touches[e.pointerId]) { touches[e.pointerId].x = e.clientX; touches[e.pointerId].y = e.clientY; }
      if (pinch && count >= 2) { zoom(pinch.size * gap() / pinch.gap); return; }
      if (!drag) {
        if (e.pointerType === "mouse") canvas.style.cursor = grip(unit(e)) ? "pointer" : "";
        return;
      }
      if (e.pointerId !== drag.id) return;
      var p = unit(e), dx = p.x - drag.x, dy = p.y - drag.y;
      var mx = e.clientX - drag.cx, my = e.clientY - drag.cy;
      if (!drag.moved && mx * mx + my * my < SLOP * SLOP) return;
      if (!drag.mode) {
        // 손가락 하나로 위아래로 끄는 것은 쪽을 넘기는 손짓이다(브라우저가 가져간다). 거리는 두 손가락으로, 마우스로는 끌어서 바꾼다
        drag.mode = Math.abs(mx) > Math.abs(my) ? "swipe" : drag.touch ? "scroll" : "zoom";
        if (drag.mode !== "scroll") canvas.style.cursor = "grabbing";
      }
      drag.moved = true;
      if (drag.mode === "swipe") {
        var was = slide, dt = Math.max(0.008, (e.timeStamp - drag.t) / 1000);
        slide = clamp(drag.slide - dx / SPAN, -1, 1);
        drag.vx = drag.vx * 0.5 + (slide - was) / dt * 0.5;
        drag.t = e.timeStamp;
        draw();
      } else if (drag.mode === "zoom") {
        // 땅에 닿은 발이 손가락을 따라온다: 발은 눈높이에서 키의 FOOT 배만큼 아래에 있다
        zoom(drag.size + dy / FOOT);
      } else if (drag.mode === "pull") {       // 손잡이가 손가락을 따라 올라온다
        lens.y = HOME.y - clamp(-dy, 0, 2 * R);
        draw();
      } else if (drag.mode === "push") {       // 렌즈의 아랫변이 손가락을 따라 내려온다
        removed = false;
        lens.y = OUT.y + clamp(dy, 0, 2 * R);
        draw();
      }
    });

    function release(e, cancelled) {
      if (touches[e.pointerId]) { delete touches[e.pointerId]; count--; }
      try { canvas.releasePointerCapture(e.pointerId); } catch (err) {}
      if (count < 2) pinch = null;
      if (!drag || e.pointerId !== drag.id) return;
      var d = drag;
      drag = null;
      canvas.style.cursor = "";
      var tap = !cancelled && !d.moved;           // 누르기만 해도 뽑히고 끼워진다
      if (d.mode === "swipe") {
        var quick = !cancelled && e.timeStamp - d.t < 90 && Math.abs(d.vx) > FLICK;
        if (cancelled) slideTo = 0;
        else if (slide > TURN || (quick && d.vx > 0 && slide > 0)) slideTo = 1;
        else if (slide < -TURN || (quick && d.vx < 0 && slide < 0)) slideTo = -1;
        else slideTo = 0;
        run();
      } else if (d.mode === "pull") {
        if (tap || (!cancelled && HOME.y - lens.y > LET_GO * 2 * R)) lensOut(); else send(HOME, false);
      } else if (d.mode === "push") {
        if (tap || (!cancelled && lens.y - OUT.y > LET_GO * 2 * R)) lensIn(); else send(OUT, true);
      }
    }
    canvas.addEventListener("pointerup", function (e) { release(e, false); });
    canvas.addEventListener("pointercancel", function (e) { release(e, true); });

    // 손가락 하나의 위아래 끌기는 브라우저가 쪽을 넘기는 데 쓴다(touch-action: pan-y). 다만 두 손가락을 댔을 때,
    // 렌즈의 손잡이를 잡았을 때, 장면을 넘기는 중일 때는 쪽이 따라 움직이지 않게 막는다
    function ours(e) {
      if (e.touches.length >= 2) return true;
      if (drag && (drag.mode === "swipe" || drag.mode === "pull" || drag.mode === "push")) return true;
      return e.touches.length === 1 && !!grip(unit(e.touches[0]));
    }
    function hold(e) { if (ours(e) && e.cancelable) e.preventDefault(); }
    canvas.addEventListener("touchstart", hold, { passive: false });
    canvas.addEventListener("touchmove", hold, { passive: false });
    // 사파리는 두 손가락 벌리기를 쪽의 확대로도 받는다. 그림 위에서는 막는다
    canvas.addEventListener("gesturestart", function (e) { e.preventDefault(); });

    // 트랙패드에서 두 손가락을 벌리고 오므리기(브라우저는 이것을 ctrl + 휠로 알려 준다). 그냥 휠은 쪽을 넘기게 둔다
    canvas.addEventListener("wheel", function (e) {
      if (!e.ctrlKey) return;
      e.preventDefault();
      zoom(size * Math.exp(-e.deltaY * 0.01));
    }, { passive: false });

    canvas.addEventListener("keydown", function (e) {
      var k = e.key;
      if (k === "ArrowRight") turn(1);
      else if (k === "ArrowLeft") turn(-1);
      else if (k === "ArrowDown" || k === "+" || k === "=") zoom(size * 1.1);
      else if (k === "ArrowUp" || k === "-") zoom(size / 1.1);
      else if ((k === "Enter" || k === " ") && scene === LENS && slide === 0) {
        if (lensTo ? lensTo.removed : removed) lensIn(); else lensOut();
      }
      else return;
      e.preventDefault();
    });

    if (window.ResizeObserver) new ResizeObserver(resize).observe(canvas);
    else window.addEventListener("resize", resize);

    if (window.matchMedia) {
      var dark = window.matchMedia("(prefers-color-scheme: dark)");
      var again = function () { colors(); draw(); };
      if (dark.addEventListener) dark.addEventListener("change", again);
      else if (dark.addListener) dark.addListener(again);
    }

    // 시험과 장면 찍기에서 들여다보는 곳. 그림은 이것을 쓰지 않는다
    canvas.sight = {
      W: W, H: H, U: U, R: R, C: C, CX: CX, CY: CY, SIZE: SIZE, GAP: GAP, SPAN: SPAN, FOOT: FOOT,
      HOME: HOME, OUT: OUT, sep: sep, tabAt: tabAt,
      state: function () { return { scene: scene, slide: slide, size: size, removed: removed, lens: { x: lens.x, y: lens.y, r: lens.r }, moving: slideTo !== null || !!lensTo }; },
      set: function (o) {
        if ("scene" in o) scene = ((o.scene % SCENES.length) + SCENES.length) % SCENES.length;
        if ("slide" in o) slide = o.slide;
        if ("size" in o) size = o.size;
        if ("removed" in o) { removed = !!o.removed; var at = removed ? OUT : HOME; lens.x = at.x; lens.y = at.y; lens.r = at.r; }
        if ("lens" in o) { lens.x = o.lens.x; lens.y = o.lens.y; lens.r = o.lens.r; }
        slideTo = null; lensTo = null;
        colors(); draw();
      }
    };

    canvas.tabIndex = 0;
    canvas.style.cursor = "";
    canvas.style.touchAction = "pan-y";
    canvas.style.aspectRatio = W + " / " + H;
    colors();
    resize();
  }

  function start() {
    var figs = document.querySelectorAll("figure.sight");
    for (var i = 0; i < figs.length; i++) setup(figs[i]);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
