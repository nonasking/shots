// 비공개 그림. 쪽에는 암호문만 있고, 암호를 넣으면 이 브라우저 안에서 풀어 보인다. 암호도 푼 그림도 밖으로 나가지 않는다.
// 열쇠는 암호에서 PBKDF2(SHA-256)로 뽑고, 파일마다 AES-256-GCM으로 잠겨 있다(앞 12바이트가 nonce). 잠그는 쪽은 add.py다.
(function () {
  var box = document.querySelector('.lock');
  if (!box) return;
  var d = box.dataset, form = box.querySelector('form'), field = form.querySelector('input[type=password]');
  var keep = form.querySelector('input[type=checkbox]'), msg = box.querySelector('.lock-msg'), shut = box.querySelector('.lock-shut');
  var NAME = 'shots-password', enc = new TextEncoder();

  function saved() {
    try { return localStorage.getItem(NAME) || sessionStorage.getItem(NAME); } catch (e) { return null; }
  }
  function forget() {
    try { localStorage.removeItem(NAME); sessionStorage.removeItem(NAME); } catch (e) {}
  }
  function bytes(b64) {
    return Uint8Array.from(atob(b64), function (c) { return c.charCodeAt(0); });
  }
  function derive(pw) {
    return crypto.subtle.importKey('raw', enc.encode(pw.normalize('NFC').trim()), 'PBKDF2', false, ['deriveKey']).then(function (raw) {
      return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: bytes(d.salt), iterations: +d.rounds, hash: 'SHA-256' }, raw, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    });
  }
  // 받아 오지 못한 것(fetch)과 풀지 못한 것(암호가 틀림)을 가른다.
  function fetched(name) {
    return fetch(d.base + name + '.enc?v=' + d.v).then(function (res) {
      if (!res.ok) throw new Error('fetch');
      return res.arrayBuffer();
    });
  }
  function open(key, name, buf) {
    var b = new Uint8Array(buf);
    return crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12), additionalData: enc.encode(name) }, key, b.subarray(12));
  }
  function url(key, name, type) {
    return fetched(name).then(function (buf) { return open(key, name, buf); }).then(function (plain) {
      return URL.createObjectURL(new Blob([plain], { type: type }));
    });
  }

  function show(meta, key) {
    var t = meta[d.lang] || meta.ko, fig = box.querySelector('.work'), ar = '--ar: ' + (meta.w / meta.h).toFixed(4);
    var wait = [url(key, 'image.webp', 'image/webp')];
    if (meta.video) wait.push(url(key, 'video.mp4', 'video/mp4'));
    else if (meta.dark) wait.push(url(key, 'image-dark.webp', 'image/webp'));
    return Promise.all(wait).then(function (u) {
      document.title = t.title + ' · shots';
      box.querySelector('h1').textContent = t.title;
      box.querySelector('.lock-when').textContent = ' · ' + meta.when;
      if (t.made) {
        var made = box.querySelector('.lock-made');
        made.querySelector('em').textContent = t.made;
        made.hidden = false;
      }
      if (meta.video) {
        // 움직이는 그림. 공개 작품과 같게: 소리 없이 되풀이하고, 누르면 멈추고 다시 누르면 움직인다.
        var v = document.createElement('video');
        v.src = u[1]; v.poster = u[0]; v.width = meta.w; v.height = meta.h; v.style.cssText = ar;
        v.setAttribute('aria-label', t.alt); v.tabIndex = 0; v.muted = true; v.loop = true; v.playsInline = true;
        var toggle = function () { if (v.paused) { v.play().catch(function () {}); } else { v.pause(); } };
        v.addEventListener('click', toggle);
        v.addEventListener('keydown', function (e) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) toggle(); } });
        fig.classList.add('moving');
        fig.appendChild(v);
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches) toggle();
      } else {
        var a = document.createElement('a'), img = document.createElement('img'), inner = img;
        img.src = u[0]; img.width = meta.w; img.height = meta.h; img.style.cssText = ar; img.alt = t.alt;
        if (meta.dark) {
          inner = document.createElement('picture');
          var s = document.createElement('source');
          s.srcset = u[1]; s.media = '(prefers-color-scheme: dark)';
          inner.appendChild(s); inner.appendChild(img);
        }
        a.href = u[0];
        a.appendChild(inner);
        // full이 있는 작품은 그림을 누르면 원본 크기 그림을 풀어서 연다.
        if (meta.full) {
          var big = null;
          a.addEventListener('click', function (e) {
            if (big) return;
            e.preventDefault();
            a.style.cursor = 'progress';
            url(key, 'full.webp', 'image/webp').then(function (f) { big = a.href = f; }).catch(function () { big = a.href; }).then(function () {
              a.style.cursor = '';
              location.href = big;
            });
          });
        }
        fig.appendChild(a);
        // 여러 쪽으로 된 작품은 넘길 때마다 그 쪽의 그림을 풀어서 보인다(pages.js).
        if (meta.pages > 1 && window.shotsPages) {
          window.shotsPages(fig, meta.pages, function (i) { return i === 1 ? Promise.resolve(u[0]) : url(key, 'image-' + i + '.webp', 'image/webp'); }, t.alts, t.alt, d.lang === 'ko');
        }
      }
      fig.hidden = false;
      box.querySelector('.text').innerHTML = t.html;
      form.hidden = true;
      shut.hidden = false;
    });
  }

  function tryOpen(pw, typed) {
    msg.textContent = '';
    form.classList.add('busy');
    return Promise.all([derive(pw), meta]).then(function (r) {
      return open(r[0], 'meta', r[1]).then(function (plain) {
        // 여기까지 오면 암호가 맞다. 이 탭에서는 다른 쪽으로 넘어가도 다시 묻지 않고, 기억하라고 했으면 이 기기에 남긴다.
        try { sessionStorage.setItem(NAME, pw); if (typed && keep.checked) localStorage.setItem(NAME, pw); } catch (e) {}
        return show(JSON.parse(new TextDecoder().decode(plain)), r[0]);
      }, function () {
        if (!typed) forget();
        throw new Error('wrong');
      });
    }).catch(function (e) {
      form.hidden = false;
      if (typed || e.message !== 'wrong') msg.textContent = e.message === 'wrong' ? d.wrong : d.fail;
      if (typed) field.select();
    }).then(function () { form.classList.remove('busy'); });
  }

  if (!window.crypto || !crypto.subtle) {
    form.hidden = false;
    msg.textContent = d.fail;
    return;
  }
  var meta = fetched('meta');
  meta.catch(function () {});
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (field.value && !form.classList.contains('busy')) tryOpen(field.value, true);
  });
  shut.querySelector('button').addEventListener('click', function () { forget(); location.reload(); });
  // 열었던 적이 있는 브라우저면 묻지 않고 연다. 기억해 둔 암호가 더는 맞지 않으면 지우고 다시 묻는다.
  var pw = saved();
  if (pw) tryOpen(pw, false); else form.hidden = false;
})();
