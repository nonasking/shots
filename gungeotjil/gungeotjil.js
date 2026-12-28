/*
 * 군것질: 검은 선이 한 쌍 있다. 두 손으로도, 끝이 갈라진 머리카락으로도, 나무로도 보인다.
 * 줄기 하나가 그림의 바닥에서 올라와 한 점에 닿고, 그 점에서 가지 다섯이 뻗는다.
 * 가지를 건드리면 건드린 곳이 갈라져 잔가지가 뻗어 나온다. 같은 곳을 여러 번 건드려
 * 갈라져 나온 조각은 그 자리의 앞 조각보다 작다. 머리카락이나 손톱 거스러미를 뜯을 때처럼.
 * 그 자리의 강도가 다하면 더는 갈라지지 않고 붉은 과라나 열매가 맺힌다. 가는 끝은 한 번만
 * 건드려도 열매가 맺힌다. 열매를 건드리면 열매도 갈라져 흰 속살과 검은 씨가 드러난다.
 *
 * 가만히 두면 아무것도 움직이지 않는다. 처음 그림은 흑백이고, 붉은 것은 건드려야 생긴다.
 *
 * 손: 손등이 보이게 엎어 펼친 한 사람의 두 손이다. 그래서 엄지가 서로 마주 보고, 두 손은 거울에 비친 꼴이다.
 * 한 점은 손목이 도는 중심(알머리뼈의 머리)이고, 가지의 길이는 거기서 손허리뼈와 손가락 마디뼈를
 * 따라 손가락 끝까지 잰 것이다. 뼈가 놓인 자리는 실제 손의 X선 사진에서 쟀고, 뼈의 길이는 평균값이다.
 * 가지는 뼈를 토막토막 따라 꺾이지 않는다. 점을 모여서 떠나 손허리손가락 관절의 자리를 지나고
 * 손가락 끝까지 긴 활 하나로 흐른다. 그래서 끝이 갈라진 머리카락으로도 보인다.
 * 두 손은 뼈대가 같고 손가락을 벌린 정도만 조금 다르다.
 *
 * 강도: 진짜 나뭇가지를 이 모양으로 두고 옆에서 밀 때 부러뜨리는 데 드는 힘을 센 것이다.
 * 굵기의 세제곱에 비례해 버티므로 밑동이 가장 세고 끝이 가장 약하다. 가지가 줄기에 붙은
 * 자리는 굵기에 비해 약하고, 굽은 자리는 결이 벌어져 조금 더 약하다.
 *
 * 피: 열매는 찔린 자리에서 나오는 피다. 가지가 지나는 손의 자리마다 그 밑을 지나는 동맥이 다르고
 * (손목의 노동맥과 자동맥, 손바닥의 동맥활, 손가락으로 가는 동맥, 손가락 양옆의 동맥, 손끝의 가는 가지),
 * 동맥이 굵을수록 피가 많이 흐른다. 열매의 부피가 그 동맥에 흐르는 피의 양에 비례한다.
 * 손끝에서는 작은 방울이 맺히고 손목에서는 큰 열매가 맺힌다.
 *
 * 쓰는 법:
 *   <figure class="gungeotjil">
 *     <canvas aria-label="…"></canvas>
 *   </figure>
 *   <script src="gungeotjil.js" defer></script>
 *
 * 누르는 곳은 선과 닫힌 열매다. 키보드로는 그림에 초점을 두고 엔터나 스페이스를 누르면 어딘가 한 곳을 건드린다.
 * 선의 색은 페이지의 CSS 변수 --ink 를 따르고 바탕은 칠하지 않는다. 열매의 붉은색, 속살의 흰색,
 * 씨의 검은색은 화면의 밝기와 상관없이 그대로다.
 * 움직임 줄이기 설정이면 잔가지와 열매가 자라는 과정 없이 바로 나타난다.
 */
(function () {
  "use strict";

  // ---- 그림의 칸. 아래의 길이는 모두 이 칸의 단위다

  var W = 1400, H = 1200;

  // ---- 손
  // 손뼈의 길이(mm): 손허리뼈, 첫마디, 중간마디, 끝마디. 엄지는 중간마디가 없다
  // (Buryanov & Kotiuk 2010, 어른 66명의 X선 사진에서 잰 평균)
  var BONES = {
    thumb:  [46.22, 31.57, 21.67],
    index:  [68.12, 39.78, 22.38, 15.82],
    middle: [64.60, 44.63, 26.33, 17.40],
    ring:   [58.00, 41.37, 25.65, 17.30],
    little: [53.69, 32.74, 18.11, 15.96]
  };
  // 뼈가 놓인 자리와 방향. 왼손을 손등 쪽에서 찍은 X선 사진에서 뼈마디의 자리를 읽어 잰 것이다
  // (Mikael Häggström, "X-ray of normal hand by dorsoplantar projection", 위키미디어 공용, CC0)
  // root 는 손목이 도는 중심(알머리뼈의 머리)에서 손허리뼈의 밑동까지의 거리(mm),
  // turn 은 토막마다 뻗는 쪽(도): 밑동까지, 손허리뼈, 첫마디, 중간마디, 끝마디.
  // 손목의 중심에서 가운뎃손가락 끝으로 가는 쪽이 0이고 엄지 쪽이 양수다
  var POSE = {
    thumb:  { root: 28.0, turn: [62.8, 44.7, 31.9, 42.6] },
    index:  { root: 24.0, turn: [44.6, 8.6, 8.7, 10.7, 4.3] },
    middle: { root: 17.5, turn: [9.8, 0.8, -1.9, -1.9, -4.9] },
    ring:   { root: 20.4, turn: [-20.6, -7.4, -10.2, -10.5, -10.1] },
    little: { root: 25.7, turn: [-42.6, -14.6, -24.1, -24.7, -16.5] }
  };
  var ORDER = ["little", "ring", "middle", "index", "thumb"];   // 손등 쪽에서 본 왼손의 왼쪽부터

  // 가지는 뼈를 토막토막 따라가지 않고, 뼈대가 정한 자리를 지나는 긴 활 하나로 흐른다.
  // 손목의 점을 모여서 떠나 차츰 벌어지고, 손허리손가락 관절의 자리를 지나며 가장 크게 벌어졌다가,
  // 손가락에서 되돌아와 끝이 손의 가운데 쪽으로 선다. 힘을 빼고 손가락을 살짝 오므린 손이다.
  // leave 는 점을 떠나는 쪽, tip 은 끝이 뻗는 쪽(도). 관절을 지날 때의 방향은 관절의 자리에 맞춰 푼다.
  // X선 사진의 뼈대에서는 떠나는 쪽이 63, 45, 10, -21, -43 이고 끝이 43, 4, -5, -10, -17 이었다
  var FLOW = {
    thumb:  { leave: 38, tip: 14 },
    index:  { leave: 12, tip: -5 },
    middle: { leave: 1, tip: -8 },
    ring:   { leave: -5, tip: -4 },
    little: { leave: -13, tip: -10 }
  };

  var MIDDLE = 660;       // 가운뎃손가락 가지의 길이. 나머지는 뼈 길이의 비로 정해진다

  // 두 손. side 가 1이면 엄지가 오른쪽(왼손), -1이면 그 거울상(오른손)이다.
  // open 은 손가락마다 끝을 더 벌린 각(도, 엄지 쪽이 양수). 엄지는 손목손허리 관절에서부터 통째로 돈다.
  // 한 사람의 두 손도 벌린 모양은 조금 다르다
  var HANDS = [
    { x: 305, y: 940, side: 1, open: { thumb: 0, index: 0, middle: 0, ring: 0, little: 0 } },
    { x: 1095, y: 940, side: -1, open: { thumb: 3, index: -3, middle: 2, ring: 2, little: -4 } }
  ];

  // ---- 선. 붓펜으로 그어 끝이 날카롭게 빠진 모양이다

  var THICK = 20;         // 가운뎃손가락 가지의 밑동 굵기. 다른 가지는 길이의 제곱근에 비례한다
  var TAPER = 1;          // 끝으로 가며 가늘어지는 꼴. 1이면 곧은 쐐기고, 크면 끝이 더 일찍 가늘어진다
  var NECK = 20;          // 줄기가 점에 닿을 때의 굵기. 가지의 밑동과 같아서 턱 없이 이어진다
  var SWELL = 0.042;      // 줄기는 아래로 갈수록 이만큼씩 굵어진다. 손목이 가장 가늘다
  // 줄기와 맨 바깥 가지가 만나는 모서리를 메우는 살. 줄기의 가장자리와 가지의 바깥 가장자리를 이어 놓고
  // 그 테두리를 통째로 고르게 문질러 편다: 줄기를 따라 내려간 길이, 가지를 따라 올라간 길이, 가장 넓게 문지르는 폭
  var WEB = [255, 240, 150];
  var HAIR = 1.3;         // 작은 화면에서도 선의 밑동이 이보다 가늘어지지 않는다(CSS px)

  // ---- 강도
  // 가지의 s 자리를 옆에서 밀면 그보다 밑동 쪽의 p 자리에 (s - p)만큼의 지렛대로 휘는 힘이 걸린다.
  // p 자리는 굵기의 세제곱만큼 버틴다. 가장 먼저 지는 자리가 그 힘을 정한다.
  var UNION = 0.5;        // 붙은 자리가 깎이는 정도. 가지와 줄기의 굵기가 같으면 절반만 버틴다
  var REACH = 1.5;        // 붙은 자리의 약함이 미치는 거리. 밑동 굵기의 배수
  var CURVE = 5;          // 굽은 자리가 깎이는 정도. 버티는 힘 / (1 + CURVE·굵기/굽은 반지름)
  var F0 = 1;             // 한 번 건드려 다하는 강도
  var GRADE = 1.2;        // 강도가 e배 될 때마다 건드려야 하는 횟수가 이만큼 는다
  var NEED = 9;           // 가장 센 곳도 이만큼 건드리면 다한다
  var SORE = 45;          // 건드린 자리의 상처가 번지는 거리. 손가락으로 같은 곳을 두드려도 조금씩 빗나가므로 넉넉하다

  // ---- 잔가지

  var TWIG_RATIO = 0.6;   // 잔가지의 밑동 굵기. 갈라진 자리의 굵기에 대한 비
  var TWIG_THICK = [1.2, 10];   // 그래도 이 사이다
  var TWIG_LONG = 125;    // 가지에서 갈라진 잔가지의 길이. 그 자리에서 처음 갈라진 것이 이만큼이고, 뒤의 것은 남은 강도만큼 짧다
  var TWIG_FADE = 0.65;   // 잔가지에서 다시 갈라질 때마다 길이가 이만큼 준다
  var SPLIT = 10;         // 갈라져 나올 때 어미 가지와 벌어진 각(도)
  var SPREAD = [28, 44];  // 다 벌어진 각
  var LIFT = [0.15, 0.4]; // 끝으로 가며 곧게 서는 쪽으로 돌아오는 정도. 가지들이 그러듯이
  var GROW = 0.5;         // 뻗는 데 걸리는 시간(초)
  var LIMBS = 600;        // 선은 모두 이만큼까지다

  // ---- 피. 가지가 지나는 자리의 밑을 지나는 동맥의 굵기(mm)
  // 동맥에 흐르는 피의 양은 굵기의 세제곱에 비례한다(머리의 법칙). 손목에서 1분에 36mL 쯤이고(잰 값),
  // 거기서 세제곱으로 줄이면 손가락 동맥이 2~4mL 로 잰 값(2.8~5.2mL)과 맞는다
  var VESSEL = {
    wrist: 2.65,          // 손목의 자동맥. 노동맥도 산 사람에서 재면 굵기와 흐르는 양이 거의 같다
    arch: 1.86,           // 얕은손바닥동맥활. 손허리뼈의 가운데쯤을 가로지른다
    common: 1.72,         // 온바닥쪽손가락동맥. 손허리뼈 사이를 지나 손가락 뿌리에서 둘로 갈라진다
    // 고유바닥쪽손가락동맥. 손가락의 양옆에 하나씩 있고 한쪽이 더 굵다: [굵은 쪽, 가는 쪽]
    mcp: [1.5, 1.3],      // 손허리손가락 관절에서
    pip: [1.3, 1.0],      // 몸쪽 손가락뼈사이 관절에서
    dip: [0.8, 0.7],      // 먼쪽 손가락뼈사이 관절에서
    thumb: [1.1, 0.81],   // 엄지 첫마디의 가운데에서
    tip: 0.4              // 손끝의 가는 가지
  };
  // 굵은 동맥이 있는 쪽. 1이면 엄지 쪽(노쪽), -1이면 새끼 쪽(자쪽). 손의 가운데를 보는 쪽이 굵다
  var MAIN = { thumb: -1, index: -1, middle: -1, ring: 1, little: 1 };

  // ---- 열매

  var FRUIT = 20;         // 반지름. 동맥의 굵기 1mm 에 이만큼이다. 부피가 피의 양에 비례하면 반지름은 굵기에 비례한다
  var FRUITS = 300;
  var POP = 0.4, OPEN = 0.32;   // 맺히는 시간, 벌어지는 시간(초)
  var SHELL = "#990c13", SEAM = "#73090e", ARIL = "#fbfaf6", SEED = "#1b1816";
  // 열매의 꼴(단위는 열매의 반지름, +x 가 가지에서 먼 쪽). 밑동, 끝, 껍질이 벌어지는 축, 밑동을 가지에 묻으려고 바깥으로 미는 길이
  var BASE = -1.22, TIP = 1.16, HINGE = -0.95, SINK = 0.4;
  var GAPE = 0.44;        // 껍질의 앞 두 쪽이 벌어지는 각(라디안). 씨가 여럿이면 1.2배
  var SEEDS = [32, 45];   // 씨의 수: 반지름이 이보다 작으면 하나, 그 사이면 둘, 크면 셋

  function rad(d) { return d * Math.PI / 180; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function smooth(t) { return t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t); }
  function out3(t) { return t <= 0 ? 0 : t >= 1 ? 1 : 1 - Math.pow(1 - t, 3); }
  // 살짝 넘쳤다가 제 크기로 돌아온다
  function back(t) {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    var c = 1.70158, u = t - 1;
    return 1 + (c + 1) * u * u * u + c * u * u;
  }

  // 손목의 중심에서 손가락 끝까지(mm)
  function reach(name) {
    var sum = POSE[name].root, b = BONES[name];
    for (var i = 0; i < b.length; i++) sum += b[i];
    return sum;
  }

  // 방향각의 마디들을 지나는 부드러운 곡선. ss 는 마디의 자리(밑동에서의 길이), aa 는 거기서 뻗는 쪽
  function spline(ss, aa) {
    var n = ss.length, m = [];
    for (var i = 0; i < n; i++) {
      var i0 = Math.max(0, i - 1), i1 = Math.min(n - 1, i + 1);
      m.push((aa[i1] - aa[i0]) / (ss[i1] - ss[i0]));
    }
    return function (s) {
      var i = 0;
      while (i < n - 2 && s > ss[i + 1]) i++;
      var h = ss[i + 1] - ss[i], u = clamp((s - ss[i]) / h, 0, 1), u2 = u * u, u3 = u2 * u;
      return (2 * u3 - 3 * u2 + 1) * aa[i] + (u3 - 2 * u2 + u) * h * m[i] +
        (3 * u2 - 2 * u3) * aa[i + 1] + (u3 - u2) * h * m[i + 1];
    };
  }

  // 방향각 f 를 따라 S 만큼 간 자리(오른쪽, 위쪽)
  function land(f, S) {
    var x = 0, y = 0, n = 64, h = S / n;
    for (var i = 0; i < n; i++) {
      var a = f((i + 0.5) * h);
      x += Math.sin(a) * h;
      y += Math.cos(a) * h;
    }
    return [x, y];
  }

  // 가지 하나가 뻗는 쪽(왼손의 것. 오른손은 부호를 뒤집는다). 길이는 그림의 단위다.
  // 손허리손가락 관절의 자리는 뼈대(POSE)를 꺾은선으로 이었을 때의 자리다. 뼈를 따라 거기까지 가는 길이만큼
  // 갔을 때 가지가 점에서 그 관절을 보는 줄 위에 오도록, 관절을 지날 때의 방향을 푼다
  function route(name, unit, open) {
    var pose = POSE[name], flow = FLOW[name], swing = name === "thumb" ? open : 0;
    var r = pose.root * unit, mc = BONES[name][0] * unit, S = r + mc, L = reach(name) * unit;
    var a0 = rad(pose.turn[0]), a1 = rad(pose.turn[1] + swing);
    var kx = r * Math.sin(a0) + mc * Math.sin(a1), ky = r * Math.cos(a0) + mc * Math.cos(a1);
    var chord = Math.atan2(kx, ky), ss = [0, S, L];
    var aa = [rad(flow.leave + swing), 0, rad(flow.tip + open)];
    function miss(q) {
      var e = land(spline(ss, [aa[0], q, aa[2]]), S);
      return Math.atan2(e[0], e[1]) - chord;
    }
    var q = 2 * chord - aa[0], m = miss(q);
    for (var i = 0; i < 30 && Math.abs(m) > 1e-9; i++) {
      var d = 1e-4;
      q -= m * d / (miss(q + d) - m);
      m = miss(q);
    }
    aa[1] = q;
    return { L: L, S: S, knuckle: [kx, ky], knots: aa, bearing: spline(ss, aa) };
  }

  // 가지를 따라 손목에서 잰 자리(mm)마다의 동맥 굵기. thick 은 손가락의 굵은 동맥 쪽인지
  function bore(name, thick) {
    var V = VESSEL, b = BONES[name], r = POSE[name].root, i = thick ? 0 : 1, k = r + b[0];
    // 엄지의 손허리뼈를 따라가는 엄지으뜸동맥은 굵기를 찾지 못해 온바닥쪽손가락동맥과 같다고 두었다
    if (name === "thumb") return [[0, V.wrist], [r + b[0] / 2, V.common], [k + b[1] / 2, V.thumb[i]], [k + b[1], V.dip[i]], [k + b[1] + b[2], V.tip]];
    return [[0, V.wrist], [r + b[0] / 2, V.arch], [r + b[0] * 0.75, V.common], [k, V.mcp[i]],
      [k + b[1], V.pip[i]], [k + b[1] + b[2], V.dip[i]], [k + b[1] + b[2] + b[3], V.tip]];
  }

  // 선의 s 자리를 side 쪽(오른쪽이 1)에서 찔렀을 때 닿는 동맥의 굵기(mm)
  // 줄기는 아래팔이라 손목의 동맥이고, 잔가지는 붙은 자리의 동맥에서 갈라진 가는 가지다
  function caliber(b, s, side) {
    if (b.kind === "stem") return VESSEL.wrist;
    if (b.kind === "twig") return lerp(b.bore, VESSEL.tip, clamp(s / b.L, 0, 1));
    var mm = clamp(s / b.L, 0, 1) * reach(b.name), kn = bore(b.name, side * b.hand * MAIN[b.name] > 0), i = 0;
    while (i < kn.length - 2 && mm > kn[i + 1][0]) i++;
    return lerp(kn[i][1], kn[i + 1][1], clamp((mm - kn[i][0]) / (kn[i + 1][0] - kn[i][0]), 0, 1));
  }

  // ---- 선 하나. 가운데 줄을 n 토막으로 나눈 점과, 점마다의 방향과 굽은 정도를 갖는다
  // bearing(t) 는 길이의 t 자리에서 선이 뻗는 쪽(라디안. 위가 0, 오른쪽이 양수)

  function make(kind, x, y, L, n, bearing, w0, w1) {
    var b = { kind: kind, L: L, n: n, w0: w0, w1: w1, x: [x], y: [y], a: [], k: [],
      force: [], need: [], sore: [], born: -1e9, gen: 0 };
    var h = L / n, e = 1e-3;
    for (var i = 0; i <= n; i++) {
      var t = i / n, t0 = Math.max(0, t - e), t1 = Math.min(1, t + e);
      b.a.push(bearing(t));
      b.k.push((bearing(t1) - bearing(t0)) / ((t1 - t0) * L));
      if (i < n) {
        var m = bearing((i + 0.5) / n);
        x += Math.sin(m) * h;
        y -= Math.cos(m) * h;
        b.x.push(x);
        b.y.push(y);
      }
    }
    return b;
  }

  // 밑동에서 s 만큼 간 자리와 거기서 뻗는 쪽
  function at(b, s) {
    var f = clamp(s / b.L, 0, 1) * b.n, i = Math.min(b.n - 1, Math.floor(f)), u = f - i;
    return { x: lerp(b.x[i], b.x[i + 1], u), y: lerp(b.y[i], b.y[i + 1], u), a: lerp(b.a[i], b.a[i + 1], u) };
  }

  // 그 자리의 굵기. 줄기는 고르게 조금 가늘어지고, 가지는 끝에서 0이 된다
  function width(b, s) {
    if (b.kind === "stem") return lerp(b.w0, b.w1, clamp(s / b.L, 0, 1));
    return b.w0 * Math.pow(clamp(1 - s / b.L, 0, 1), TAPER);
  }

  // 붙은 자리가 버티는 비율. 붙은 곳보다 가늘수록 잘 붙는다
  function hold(w, onto) {
    var ratio = Math.min(1, w / onto);
    return 1 - UNION * ratio * ratio;
  }

  // 자리마다 부러뜨리는 데 드는 힘과, 그만큼 건드려야 하는 횟수를 매긴다
  // grip 은 밑동이 붙은 자리가 버티는 비율, root 는 그 밑으로 이어진 줄기
  function grade(b, grip, root) {
    var d = [], hard = [], i, j, s;
    for (i = 0; i <= b.n; i++) {
      s = b.L * i / b.n;
      d[i] = Math.max(0.01, width(b, s));
      var joint = b.kind === "stem" ? 1 : 1 - (1 - grip) * Math.exp(-s / (REACH * b.w0));
      hard[i] = joint / (1 + CURVE * d[i] * Math.abs(b.k[i]));
    }
    for (i = 0; i <= b.n; i++) {
      s = b.L * i / b.n;
      var F = Infinity;
      for (j = 0; j <= i; j++) F = Math.min(F, hard[j] * d[j] * d[j] * d[j] / (s - b.L * j / b.n + d[i]));
      if (root) {
        for (j = 0; j <= root.n; j++) {
          var up = root.L * j / root.n, dr = width(root, up);
          F = Math.min(F, dr * dr * dr / (s + root.L - up + d[i]));
        }
      }
      b.force[i] = F;
      b.need[i] = clamp(Math.round(1 + GRADE * Math.log(F / F0)), 1, NEED);
    }
  }

  // 처음의 선: 손마다 줄기 하나와 가지 다섯
  function hands() {
    var all = [], mid = reach("middle");
    for (var h = 0; h < HANDS.length; h++) {
      var hand = HANDS[h];
      // 줄기는 그림의 바닥 아래에서 시작해 점까지 곧게 선다
      var tall = H + 10 - hand.y;
      var stem = make("stem", hand.x, H + 10, tall, 12, function () { return 0; }, NECK + SWELL * tall, NECK);
      grade(stem, 1, null);
      all.push(stem);
      for (var r = 0; r < ORDER.length; r++) {
        (function (name) {
          var way = route(name, MIDDLE / mid, hand.open[name]), L = way.L, w0 = THICK * Math.sqrt(L / MIDDLE);
          var b = make("ray", hand.x, hand.y, L, 80, function (t) { return hand.side * way.bearing(t * L); }, w0);
          b.name = name;
          b.hand = hand.side;
          b.way = way;
          grade(b, hold(w0, NECK), stem);
          all.push(b);
        })(ORDER[hand.side > 0 ? r : ORDER.length - 1 - r]);
      }
    }
    return all;
  }

  // ---- 그리기와 다루기

  function setup(fig) {
    var canvas = fig.querySelector("canvas");
    if (!canvas || !canvas.getContext) return;
    var ctx = canvas.getContext("2d");
    var reduce = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

    var ink = "#211f1c";
    var cw = 0, ch = 0, dpr = 1, k = 1;   // k 는 화면의 1px 이 그림 칸의 몇 단위인지의 역수
    var raf = 0, last = 0, clock = 0, until = 0;
    var limbs = hands();
    var fruits = [];
    var coarse = false;    // 마지막으로 닿은 것이 손가락이면 넉넉하게 잡아 준다
    var seed = 0x9e3779b9; // 누를 때마다 달라지는 것들은 이 차례를 따른다. 같은 곳을 같은 차례로 누르면 같은 그림이 된다

    function rnd() {
      seed = (seed + 0x6d2b79f5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }

    function colors() {
      ink = getComputedStyle(fig).getPropertyValue("--ink").trim() || "#211f1c";
    }

    function resize() {
      var w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      dpr = Math.min(window.devicePixelRatio || 1, 3, 4096 / w);
      cw = w; ch = h; k = w / W;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      draw();
    }

    // 선이 얼마나 뻗었는지. 0에서 1
    function grown(b) { return out3((clock - b.born) / GROW); }

    // 선 하나의 테두리를 길에 보탠다. 왼쪽 가장자리를 따라 올라가 끝을 찍고 오른쪽 가장자리로 내려온다
    function trace(b) {
      var g = grown(b);
      if (g <= 0) return;
      var Lg = b.L * g, m = Math.max(2, Math.ceil(b.n * g)), i, p, hw;
      // 작은 화면에서는 밑동을 조금 굵게 잡아 준다. 잔가지는 그래도 갈라져 나온 자리보다 굵지 않다
      var base = Math.max(b.w0, b.onto ? Math.min(HAIR / k, b.onto) : HAIR / k) * Math.sqrt(g);   // 뻗는 동안에는 가늘다가 굵어진다
      var right = [];
      for (i = 0; i <= m; i++) {
        p = at(b, Lg * i / m);
        hw = (b.kind === "stem" ? width(b, Lg * i / m) : base * Math.pow(1 - i / m, TAPER)) / 2;
        var nx = Math.cos(p.a) * hw, ny = Math.sin(p.a) * hw;
        if (i === 0) ctx.moveTo(p.x - nx, p.y - ny); else ctx.lineTo(p.x - nx, p.y - ny);
        right.push(p.x + nx, p.y + ny);
      }
      for (i = m; i >= 0; i--) ctx.lineTo(right[i * 2], right[i * 2 + 1]);
      ctx.closePath();
    }

    // 줄기와 맨 바깥 가지 사이의 모서리를 메우는 살의 테두리. side 는 왼쪽이 -1, 오른쪽이 1
    // 줄기의 가장자리를 올라와 가지의 바깥 가장자리로 넘어가는 줄(점에서 꺾인다)을 앞뒤로 평균해 편다.
    // 평균하는 폭은 점에서 가장 넓고 두 끝에서 0이라, 살은 줄기와 가지의 가장자리에서 흔적 없이 시작하고 끝난다.
    // 모서리가 안으로 팬 곳이라 평균하면 늘 바깥으로 나오므로 살이 선을 파먹지 않는다
    // 줄기와 처음의 가지는 바뀌지 않으므로 화면의 크기가 같으면 한 번만 셈한다
    var webs = {};
    function web(h, side) {
      var key = h + ":" + side;
      if (webs[key] && webs[key].k === k) return webs[key].pts;
      var stem = limbs[h * 6], b = limbs[h * 6 + (side < 0 ? 1 : 5)], pts = [], n = 96, taps = 40, i, j;
      // s 가 음수면 점에서 그만큼 내려간 줄기의 가장자리, 양수면 그만큼 올라간 가지의 가장자리
      function edge(s) {
        var p, hw;
        if (s < 0) { p = at(stem, stem.L + s); return [p.x + side * width(stem, stem.L + s) / 2, p.y - Math.min(0, stem.L + s)]; }
        p = at(b, s);
        hw = Math.max(b.w0, HAIR / k) * Math.pow(1 - s / b.L, TAPER) / 2;
        return [p.x + side * Math.cos(p.a) * hw, p.y + side * Math.sin(p.a) * hw];
      }
      for (i = 0; i <= n; i++) {
        var s = lerp(-WEB[0], WEB[1], i / n), r = WEB[2] * (s < 0 ? smooth(1 + s / WEB[0]) : smooth(1 - s / WEB[1]));
        var x = 0, y = 0, sum = 0;
        for (j = -taps; j <= taps; j++) {
          var c = Math.cos(j / taps * Math.PI / 2), wgt = c * c, q = edge(s + r * j / taps);
          x += q[0] * wgt; y += q[1] * wgt; sum += wgt;
        }
        pts.push([x / sum, y / sum]);
      }
      // 가지와 줄기의 한가운데로 해서 돌아온다. 살이 선과 틈 없이 겹친다
      for (i = 12; i >= 0; i--) { var m = at(b, WEB[1] * i / 12); pts.push([m.x, m.y]); }
      var foot = at(stem, stem.L - WEB[0]);
      pts.push([foot.x, foot.y]);
      // 길이 도는 쪽을 선의 테두리와 맞춘다. 반대로 돌면 겹친 곳이 빈다
      var area = 0;
      for (i = 0; i < pts.length; i++) { var nx = pts[(i + 1) % pts.length]; area += pts[i][0] * nx[1] - nx[0] * pts[i][1]; }
      webs[key] = { k: k, pts: pts, turn: area < 0 ? -1 : 1 };
      return pts;
    }

    // ---- 과라나 열매를 옆에서 본 꼴
    // 몸은 서양배 꼴이다. 가지 쪽(-x)이 좁고 끝(+x)이 살짝 뾰족하다. 껍질은 세 쪽이고, 끝에서부터 갈라져
    // 앞의 두 쪽이 밑동을 축으로 벌어지며 뒤의 한 쪽은 바탕으로 남는다

    // 몸의 한쪽 가장자리. 밑동에서 끝으로 가거나(home 이 아닐 때) 끝에서 밑동으로 돌아온다
    function flank(s, home) {
      if (!home) {
        ctx.bezierCurveTo(-0.9, s * 0.1, -0.8, s * 0.93, 0.05, s * 0.93);
        ctx.bezierCurveTo(0.66, s * 0.93, 0.98, s * 0.5, 1.0, s * 0.14);
        ctx.quadraticCurveTo(1.02, s * 0.03, TIP, 0);
      } else {
        ctx.quadraticCurveTo(1.02, s * 0.03, 1.0, s * 0.14);
        ctx.bezierCurveTo(0.98, s * 0.5, 0.66, s * 0.93, 0.05, s * 0.93);
        ctx.bezierCurveTo(-0.8, s * 0.93, -0.9, s * 0.1, BASE, s * 0.06);
      }
    }

    // 껍질의 앞쪽 한 쪽(위가 -1, 아래가 1). 벌어질수록 안쪽 가장자리가 오목해진다
    function valve(s, hollow) {
      ctx.beginPath();
      ctx.moveTo(BASE, s * 0.06);
      flank(s, false);
      ctx.quadraticCurveTo(0.2, s * hollow, HINGE, 0);
      ctx.closePath();
    }

    // 씨 하나. 흰 속살이 가지 쪽 절반을 컵처럼 감싸서, 옆에서 보면 바깥 절반은 검고 안쪽 절반은 희다
    // part 가 1이면 속살만, 2면 씨만 그린다(씨가 여럿일 때 이웃의 속살이 씨를 덮지 않게 하려고)
    function pip(x, y, r, turn, part) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(turn);
      if (part !== 2) {
        ctx.beginPath();
        ctx.arc(-0.12 * r, 0, 1.08 * r, 0, Math.PI * 2);
        ctx.fillStyle = ARIL;
        ctx.fill();
      }
      if (part !== 1) {
        ctx.save();
        // 속살의 테두리. 가운데가 가지 쪽으로 조금 휜다
        ctx.beginPath();
        ctx.moveTo(0.05 * r, -1.3 * r);
        ctx.quadraticCurveTo(-0.35 * r, 0, 0.05 * r, 1.3 * r);
        ctx.lineTo(3 * r, 1.3 * r);
        ctx.lineTo(3 * r, -1.3 * r);
        ctx.closePath();
        ctx.clip();
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fillStyle = SEED;
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }

    function drawFruit(f) {
      var pop = back((clock - f.born) / POP);
      if (pop <= 0) return;
      var open = f.open === null ? 0 : smooth((clock - f.open) / OPEN);
      var ang = GAPE * open * (f.seeds > 1 ? 1.2 : 1), i, s;
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.out);
      ctx.scale(f.r, f.r);
      // 자루 없이 밑동이 가지에 묻힌다. 핏방울이 맺히듯 그 밑동에서부터 부푼다
      ctx.translate(BASE + SINK, 0);
      ctx.scale(pop, pop);
      ctx.translate(-BASE, 0);
      // 뒤쪽 껍질. 닫혔을 때의 몸 그대로이고, 벌어진 뒤에는 속살과 씨의 바탕이 된다
      ctx.beginPath();
      ctx.moveTo(BASE, -0.06);
      flank(-1, false);
      flank(1, true);
      ctx.closePath();
      ctx.fillStyle = SHELL;
      ctx.fill();
      if (open > 0) {
        // 벌어진 틈으로 보이는 뒤쪽 껍질의 안쪽 면은 어둡다. 이것이 벌어진 윤곽을 드러낸다.
        // 가장자리가 앞의 껍질 밖으로 비치지 않게 조금 줄여 칠한다
        ctx.save();
        ctx.translate(-0.02, 0);
        ctx.scale(0.97, 0.955);
        ctx.beginPath();
        ctx.moveTo(BASE, -0.06);
        flank(-1, false);
        flank(1, true);
        ctx.closePath();
        ctx.fillStyle = SEAM;
        ctx.fill();
        ctx.restore();
        // 씨는 벌어질수록 끝 쪽으로 밀려 나오며 커진다
        var sx = lerp(0.05, 0.36, open), grow = lerp(0.7, 1, open);
        if (f.seeds === 1) pip(sx, 0, 0.47 * grow, 0);
        else {
          var three = f.seeds === 3, bx = three ? sx - 0.16 : sx, by = (three ? 0.46 : 0.38) * grow;
          var br = (three ? 0.31 : 0.35) * grow, bt = three ? 0.4 : 0.25, part;
          for (part = 1; part <= 2; part++) { pip(bx, -by, br, -bt, part); pip(bx, by, br, bt, part); }
          if (three) pip(sx + 0.2, 0, br, 0);   // 셋째는 앞에 놓인다
        }
      }
      // 앞의 두 쪽. 선은 긋지 않는다
      for (i = 0; i < 2; i++) {
        s = i ? 1 : -1;
        ctx.save();
        ctx.translate(HINGE, 0);
        ctx.rotate(s * ang);
        ctx.translate(-HINGE, 0);
        valve(s, 0.3 * open);
        ctx.fillStyle = SHELL;
        ctx.fill();
        ctx.restore();
      }
      if (open <= 0) {
        // 닫힌 열매의 갈라질 자리
        ctx.beginPath();
        ctx.moveTo(1.02, 0);
        ctx.quadraticCurveTo(0.1, -0.05, -0.85, 0);
        ctx.quadraticCurveTo(0.1, 0.05, 1.02, 0);
        ctx.closePath();
        ctx.fillStyle = SEAM;
        ctx.fill();
      }
      ctx.restore();
    }

    function draw() {
      if (!cw) return;
      ctx.setTransform(dpr * k, 0, 0, dpr * k, 0, 0);
      ctx.clearRect(0, 0, W, ch / k);
      // 선은 모두 한 길에 담아 한 번에 칠한다. 겹친 곳에도 이음매가 없고 색이 고르다
      ctx.beginPath();
      for (var i = 0; i < limbs.length; i++) trace(limbs[i]);
      // 줄기의 머리. 가지 다섯이 이 둥근 마디에서 나온다
      for (var h = 0; h < HANDS.length; h++) {
        ctx.moveTo(HANDS[h].x + NECK / 2, HANDS[h].y);
        ctx.arc(HANDS[h].x, HANDS[h].y, NECK / 2, 0, Math.PI * 2);
        // 줄기와 맨 바깥 가지 사이의 모서리를 메운다. 선의 테두리와 같은 쪽으로 돌아야 겹친 곳이 비지 않는다
        for (var sd = -1; sd <= 1; sd += 2) {
          var w = web(h, sd), back = webs[h + ":" + sd].turn < 0, m = w.length, j;
          ctx.moveTo(w[back ? m - 1 : 0][0], w[back ? m - 1 : 0][1]);
          for (j = 1; j < m; j++) ctx.lineTo(w[back ? m - 1 - j : j][0], w[back ? m - 1 - j : j][1]);
          ctx.closePath();
        }
      }
      ctx.fillStyle = ink;
      ctx.fill();
      for (var f = 0; f < fruits.length; f++) drawFruit(fruits[f]);
    }

    function frame(now) {
      raf = 0;
      clock += last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      draw();
      if (clock < until) raf = requestAnimationFrame(frame);
      else last = 0;
    }

    // 움직일 것이 생겼다. sec 초 동안 장면을 넘긴다
    function wake(sec) {
      if (reduce) { draw(); return; }
      until = Math.max(until, clock + sec);
      if (!raf) raf = requestAnimationFrame(frame);
    }

    // ---- 건드리기

    // 갈라져 잔가지가 뻗는다
    function sprout(b, s, side) {
      if (limbs.length >= LIMBS) return null;
      // 뜯겨 나온 조각은 그 자리의 앞 조각보다 작다. 조각이 나갈 때마다 그 자리에 남은 것이 줄기 때문이다.
      // 이번에 건드리기 전에 그 자리에 남아 있던 강도의 몫만큼, 굵기와 길이를 같은 비율로 줄인다
      // (찢겨 나오는 띠는 꼭지각이 일정한 세모라서 길이가 폭에 비례한다). 강도는 가운데 줄의 양쪽을 합쳐 센다
      var all = need(b, s), left = clamp((all - hurt(b, s) + 1) / all, 0, 1);
      var wp = width(b, s), w0 = Math.max(TWIG_THICK[0], clamp(TWIG_RATIO * wp, TWIG_THICK[0], TWIG_THICK[1]) * left);
      var L = TWIG_LONG * Math.pow(TWIG_FADE, b.gen) * left;
      var p = at(b, s), a0 = p.a + side * rad(SPLIT), a1 = p.a + side * rad(lerp(SPREAD[0], SPREAD[1], rnd()));
      var a2 = a1 * (1 - lerp(LIFT[0], LIFT[1], rnd()));
      // 어미 가지와 거의 나란히 갈라져 나와 벌어지고, 끝으로 가며 조금 선다
      var t = make("twig", p.x, p.y, L, 16, function (u) {
        if (u <= 0.45) return lerp(a0, a1, smooth(u / 0.3));
        return lerp(a1, a2, smooth((u - 0.45) / 0.55));
      }, w0);
      t.gen = b.gen + 1;
      t.onto = wp;
      t.left = left;
      t.bore = Math.max(VESSEL.tip, caliber(b, s, side) * Math.min(1, w0 / wp));
      t.born = reduce ? -1e9 : clock;
      grade(t, hold(w0, wp), null);
      limbs.push(t);
      return t;
    }

    // 열매가 앉을 자리. 가지의 옆구리에 붙고, 끝에서는 끝에 꿰인다
    function seat(b, s, side, r) {
      var p = at(b, s);
      if (b.kind !== "stem" && b.L - s < r * 0.5) {
        p = at(b, b.L);
        return { x: p.x + Math.sin(p.a) * r * 0.55, y: p.y - Math.cos(p.a) * r * 0.55, out: p.a - Math.PI / 2 };
      }
      var off = width(b, s) / 2 + r * 0.8;
      // 꼭지는 가지의 바깥을 보되 가지 끝 쪽으로 조금 기운다
      var lean = p.a + side * rad(lerp(62, 88, rnd()));
      return { x: p.x + Math.cos(p.a) * side * off, y: p.y + Math.sin(p.a) * side * off, out: lean - Math.PI / 2 };
    }

    function free(x, y, r) {
      for (var i = 0; i < fruits.length; i++) {
        var f = fruits[i], dx = f.x - x, dy = f.y - y, gap = (f.r + r) * 0.9;
        if (dx * dx + dy * dy < gap * gap) return false;
      }
      return true;
    }

    // 열매가 맺힌다. 크기는 찔린 동맥의 굵기를 따른다. 건드린 자리가 차 있으면 반대쪽, 그다음에는 가지를 따라 옆자리를 찾는다. 자리가 없으면 맺히지 않는다
    function bear(b, s, side) {
      if (fruits.length >= FRUITS) return null;
      var r = FRUIT * caliber(b, s, side);
      var steps = [0, 1, -1, 2, -2, 3, -3, 4, -4];
      for (var i = 0; i < steps.length; i++) {
        var ss = s + steps[i] * r * 0.9;
        if (ss < 0 || ss > b.L) continue;
        for (var j = 0; j < 2; j++) {
          var c = seat(b, ss, j ? -side : side, r);
          if (!free(c.x, c.y, r)) continue;
          var f = { x: c.x, y: c.y, r: r, out: c.out, seeds: r < SEEDS[0] ? 1 : r < SEEDS[1] ? 2 : 3, born: reduce ? -1e9 : clock, open: null };
          fruits.push(f);
          return f;
        }
      }
      return null;
    }

    // 그 자리에 쌓인 상처. 가까이 건드린 것일수록 크게 센다
    function hurt(b, s) {
      var sum = 0;
      for (var i = 0; i < b.sore.length; i++) {
        var d = (s - b.sore[i]) / SORE;
        sum += Math.exp(-d * d);
      }
      return sum;
    }

    // 그 자리가 다하기까지 건드려야 하는 횟수
    function need(b, s) { return b.need[Math.round(clamp(s / b.L, 0, 1) * b.n)]; }

    // 가지의 s 자리를 건드린다. side 는 건드린 쪽(오른쪽이 1)
    // 강도가 남아 있으면 갈라져 잔가지가 뻗고, 다했으면 열매가 맺힌다
    function touch(b, s, side) {
      b.sore.push(s);
      if (hurt(b, s) + 1e-6 >= need(b, s)) bear(b, s, side);
      else sprout(b, s, side);
      wake(Math.max(GROW, POP) + 0.05);
    }

    // 열매를 건드리면 열매가 갈라진다
    function crack(f) {
      f.open = reduce ? -1e9 : clock;
      wake(OPEN + 0.05);
    }

    // 그림 칸의 (px, py)에 있는 것. 닫힌 열매가 선보다 먼저다. slack 은 선에서 벗어나도 잡아 주는 거리
    // 이미 벌어진 열매는 잡히지 않는다. 그 밑의 가지를 건드리게 된다
    function find(px, py, slack) {
      var i, j, best = null, gap = slack * 0.4;
      for (i = fruits.length - 1; i >= 0; i--) {
        // 열매의 몸은 앉은 자리에서 끝 쪽으로 길다. 앉은 자리에서 끝 쪽으로 1.5 SINK 만큼 뻗은 토막까지의 거리로 잰다
        var f = fruits[i], fx = px - f.x, fy = py - f.y, fu = clamp((fx * Math.cos(f.out) + fy * Math.sin(f.out)) / f.r, 0, 1.5 * SINK);
        fx -= Math.cos(f.out) * f.r * fu; fy -= Math.sin(f.out) * f.r * fu;
        var fg = Math.sqrt(fx * fx + fy * fy) - f.r;
        if (f.open === null && fg < gap) { gap = fg; best = { fruit: f }; }
      }
      if (best) return best;
      gap = slack;
      for (i = 0; i < limbs.length; i++) {
        var b = limbs[i], Lg = b.L * grown(b), h = b.L / b.n;
        for (j = 0; j < b.n && j * h < Lg; j++) {
          var ax = b.x[j], ay = b.y[j], vx = b.x[j + 1] - ax, vy = b.y[j + 1] - ay;
          var u = clamp(((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy), 0, 1);
          var s = Math.min(Lg, (j + u) * h), dx = px - (ax + vx * u), dy = py - (ay + vy * u);
          var g = Math.sqrt(dx * dx + dy * dy) - width(b, s) / 2;
          if (g < gap) {
            gap = g;
            // 가운데 줄의 어느 쪽을 건드렸는지. 한가운데면 아무 쪽이나
            var a = lerp(b.a[j], b.a[j + 1], u), across = dx * Math.cos(a) + dy * Math.sin(a);
            best = { limb: b, s: s, across: across };
          }
        }
      }
      return best;
    }

    function spot(e) {
      var r = canvas.getBoundingClientRect();
      return find((e.clientX - r.left) / k, (e.clientY - r.top) / k, (coarse ? 14 : 5) / k);
    }

    canvas.addEventListener("pointerdown", function (e) { coarse = e.pointerType === "touch"; });
    canvas.addEventListener("click", function (e) {
      var hit = spot(e);
      if (!hit) return;
      if (hit.fruit) crack(hit.fruit);
      else touch(hit.limb, hit.s, Math.abs(hit.across) < 0.5 ? (rnd() < 0.5 ? -1 : 1) : hit.across < 0 ? -1 : 1);
    });
    canvas.addEventListener("pointermove", function (e) {
      if (e.pointerType !== "mouse") return;
      coarse = false;
      var hit = spot(e);
      canvas.style.cursor = hit ? "pointer" : "default";
    });
    // 키보드로는 어딘가 한 곳을 건드린다. 긴 선일수록 자주 걸린다
    canvas.addEventListener("keydown", function (e) {
      if (e.key !== " " && e.key !== "Enter") return;
      e.preventDefault();
      if (e.repeat) return;
      var total = 0, i;
      for (i = 0; i < limbs.length; i++) if (limbs[i].kind !== "stem") total += limbs[i].L;
      var pick = rnd() * total;
      for (i = 0; i < limbs.length; i++) {
        if (limbs[i].kind === "stem") continue;
        if (pick < limbs[i].L) break;
        pick -= limbs[i].L;
      }
      if (i < limbs.length) touch(limbs[i], pick, rnd() < 0.5 ? -1 : 1);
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
    canvas.gungeotjil = { W: W, H: H, limbs: limbs, fruits: fruits, at: at, width: width, reach: reach, pose: POSE, bones: BONES, flow: FLOW, hands: HANDS, caliber: caliber, vessel: VESSEL, web: web, main: MAIN, fruit: FRUIT, shape: { base: BASE, tip: TIP, sink: SINK, seeds: SEEDS } };

    canvas.tabIndex = 0;
    canvas.style.cursor = "default";
    canvas.style.touchAction = "pan-y";
    colors();
    resize();
  }

  function start() {
    var figs = document.querySelectorAll("figure.gungeotjil");
    for (var i = 0; i < figs.length; i++) setup(figs[i]);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
