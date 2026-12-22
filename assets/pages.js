// 여러 쪽으로 된 작품. 그림 아래에 앞뒤 단추와 쪽 번호(2 / 6)가 나오고, 좌우 화살표 글쇠나 그림을 옆으로 쓸어서도 넘긴다.
// 주소 끝의 #3은 셋째 쪽이다. 틀의 크기는 첫 쪽의 비율로 두어서 넘길 때 글이 밀리지 않는다.
// 공개 작품은 이 파일이 틀(figure.paged)을 찾아 스스로 붙고, 비공개 작품은 lock.js가 그림을 푼 뒤에 부른다.
(function () {
  // fig: 그림 틀(a > img가 들어 있다), n: 쪽수, source(i): i쪽(1부터) 그림의 주소를 주는 약속, alts: 쪽마다의 설명(빈 쪽은 alt가 대신한다), ko: 한국어판인가
  function pages(fig, n, source, alts, alt, ko) {
    var a = fig.querySelector('a'), img = fig.querySelector('img'), got = {}, at = 0;
    function said(i) { return (alts && alts[i - 1]) || alt || ''; }
    var bar = document.createElement('figcaption'), prev = document.createElement('button'), next = document.createElement('button'), num = document.createElement('span');
    function arrow(b, d, label) {
      b.type = 'button'; b.title = label; b.setAttribute('aria-label', label);
      b.innerHTML = '<svg viewBox="0 0 16 16" width="1em" height="1em" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="' + (d < 0 ? 'M10 3 L5 8 L10 13' : 'M6 3 L11 8 L6 13') + '"/></svg>';
      b.addEventListener('click', function () { go(at + d); });
    }
    function get(i) { return got[i] || (got[i] = source(i)); }
    function go(i, quiet) {
      if (i < 1 || i > n || i === at) return;
      at = i;
      prev.disabled = i === 1; next.disabled = i === n;
      num.textContent = i + ' / ' + n;
      if (!quiet) { try { history.replaceState(null, '', i === 1 ? location.pathname + location.search : '#' + i); } catch (e) {} }
      fig.classList.add('turning');
      get(i).then(function (u) {
        if (at !== i) return;
        img.src = u; a.href = u; img.alt = said(i);
        fig.classList.remove('turning');
        if (i < n) get(i + 1).catch(function () {}); // 다음 쪽을 미리 받아 둔다
      }, function () { delete got[i]; if (at === i) fig.classList.remove('turning'); });
    }
    arrow(prev, -1, ko ? '앞 쪽' : 'Previous');
    arrow(next, 1, ko ? '다음 쪽' : 'Next');
    num.setAttribute('aria-live', 'polite');
    bar.className = 'pager';
    bar.appendChild(prev); bar.appendChild(num); bar.appendChild(next);
    fig.appendChild(bar);
    fig.classList.add('paged');
    document.addEventListener('keydown', function (e) {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      if (e.key === 'ArrowLeft') go(at - 1); else if (e.key === 'ArrowRight') go(at + 1);
    });
    var x0 = null, y0 = 0;
    fig.addEventListener('touchstart', function (e) { x0 = e.touches.length === 1 ? e.touches[0].clientX : null; y0 = e.touches[0].clientY; }, { passive: true });
    fig.addEventListener('touchend', function (e) {
      if (x0 === null) return;
      var dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
      x0 = null;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) go(at + (dx < 0 ? 1 : -1));
    }, { passive: true });
    window.addEventListener('hashchange', function () { go(+location.hash.slice(1) || 1, true); });
    got[1] = Promise.resolve(img.currentSrc || img.src);
    img.alt = said(1);
    at = 1; prev.disabled = true; next.disabled = n === 1; num.textContent = '1 / ' + n;
    var want = +location.hash.slice(1);
    if (want > 1 && want <= n) go(want, true); else get(2).catch(function () {});
  }
  window.shotsPages = pages;
  var fig = document.querySelector('figure.work[data-pages]');
  if (!fig) return;
  var d = fig.dataset, alts = [];
  try { alts = JSON.parse(d.alts || '[]') || []; } catch (e) {}
  pages(fig, +d.pages, function (i) {
    var u = d.base + (i === 1 ? '' : '-' + i) + '.webp?v=' + d.v;
    return new Promise(function (ok, no) { var im = new Image(); im.onload = function () { ok(u); }; im.onerror = no; im.src = u; });
  }, alts, d.alt, d.lang === 'ko');
})();
