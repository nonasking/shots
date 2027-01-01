// 비공개 그림. 쪽에는 암호문만 있고, 암호를 넣으면 이 브라우저 안에서 풀어 보인다. 암호도 푼 그림도 밖으로 나가지 않는다.
// 열쇠는 암호에서 PBKDF2(SHA-256)로 뽑고, 파일마다 AES-256-GCM으로 잠겨 있다(앞 12바이트가 nonce). 잠그는 쪽은 add.py다.
// 열쇠 하나로 비공개 그림 전부가 잠겨 있다. 「습작」(목록, data-works가 있다)에서도 작품 쪽에서도 이 파일이 푼다.
(function () {
  var box = document.querySelector('.lock');
  if (!box) return;
  var d = box.dataset, form = box.querySelector('form'), field = form.querySelector('input[type=password]');
  var keep = form.querySelector('input[type=checkbox]'), msg = box.querySelector('.lock-msg'), shut = box.querySelector('.lock-shut');
  var NAME = 'shots-key', enc = new TextEncoder(), listing = d.works !== undefined;

  function saved() {
    try { return localStorage.getItem(NAME) || sessionStorage.getItem(NAME); } catch (e) { return null; }
  }
  function forget() {
    try { localStorage.removeItem(NAME); sessionStorage.removeItem(NAME); } catch (e) {}
  }
  function bytes(b64) {
    return Uint8Array.from(atob(b64), function (c) { return c.charCodeAt(0); });
  }
  function text(buf) {
    return btoa(Array.prototype.map.call(new Uint8Array(buf), function (c) { return String.fromCharCode(c); }).join(''));
  }
  function parse(plain) {
    return JSON.parse(new TextDecoder().decode(plain));
  }
  // 암호에서 뽑은 열쇠(32바이트). 기억해 두는 것은 암호가 아니라 이것이다.
  function derive(pw) {
    return crypto.subtle.importKey('raw', enc.encode(pw.normalize('NFC').trim()), 'PBKDF2', false, ['deriveBits']).then(function (raw) {
      return crypto.subtle.deriveBits({ name: 'PBKDF2', salt: bytes(d.salt), iterations: +d.rounds, hash: 'SHA-256' }, raw, 256);
    });
  }
  // 받아 오지 못한 것(fetch)과 풀지 못한 것(암호가 틀림)을 가른다. base는 작품의 주소, v는 그 작품의 암호문이 바뀔 때마다 바뀌는 꼬리표다.
  function fetched(base, name, v) {
    return fetch(base + name + '.enc?v=' + v).then(function (res) {
      if (!res.ok) throw new Error('fetch');
      return res.arrayBuffer();
    });
  }
  function open(key, name, buf) {
    var b = new Uint8Array(buf);
    return crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12), additionalData: enc.encode(name) }, key, b.subarray(12));
  }
  function blob(key, base, name, v, type) {
    return fetched(base, name, v).then(function (buf) { return open(key, name, buf); }).then(function (plain) {
      return URL.createObjectURL(new Blob([plain], { type: type }));
    });
  }
  function url(key, name, type) {
    return blob(key, d.base, name, d.v, type);
  }

  // 습작: 작품마다 제목과 목록용 그림을 풀어, 첫 화면의 목록과 같은 모양으로 날짜가 늦은 것부터 늘어놓는다.
  function list(key) {
    var ul = box.querySelector('.gallery'), none = box.querySelector('.lock-none'), en = d.lang === 'en';
    var works = d.works ? d.works.split(',') : [];
    return Promise.all(works.map(function (w) {
      var p = w.split(':'), base = d.root + p[0] + '/';
      return fetched(base, 'meta', p[1]).then(function (buf) { return open(key, 'meta', buf); }).then(function (plain) {
        var meta = parse(plain), names = meta.dark ? ['thumb.webp', 'thumb-dark.webp'] : ['thumb.webp'];
        return Promise.all(names.map(function (n) { return blob(key, base, n, p[1], 'image/webp'); })).then(function (u) {
          return { meta: meta, base: base, u: u };
        });
      }).catch(function () { return null; });
    })).then(function (all) {
      all = all.filter(Boolean).sort(function (a, b) { return a.meta.date < b.meta.date ? 1 : -1; });
      all.forEach(function (w) {
        var t = (en && w.meta.en) || w.meta.ko, li = document.createElement('li'), a = document.createElement('a'), img = document.createElement('img'), inner = img;
        li.style.cssText = '--ar: ' + (w.meta.w / w.meta.h).toFixed(4);
        a.href = w.base + (en && w.meta.en ? 'en/' : '');
        img.src = w.u[0]; img.width = w.meta.w; img.height = w.meta.h; img.alt = t.title + ': ' + t.alt;
        if (w.meta.dark) {
          inner = document.createElement('picture');
          var s = document.createElement('source');
          s.srcset = w.u[1]; s.media = '(prefers-color-scheme: dark)';
          inner.appendChild(s); inner.appendChild(img);
        }
        a.appendChild(inner); li.appendChild(a);
        ul.appendChild(li);
      });
      if (all.length < works.length || !works.length) {
        none.textContent = works.length ? d.fail : d.none;
        none.hidden = false;
      }
      ul.hidden = false;
      form.hidden = true;
      shut.hidden = false;
    });
  }

  function show(meta, key) {
    var t = meta[d.lang] || meta.ko, fig = box.querySelector('.work'), ar = '--ar: ' + (meta.w / meta.h).toFixed(4);
    // 스크립트가 그리는 그림은 멈춘 그림을 받지 않는다. 스크립트만 풀어서 돌린다.
    var wait = [meta.script ? url(key, meta.script, 'text/javascript') : url(key, 'image.webp', 'image/webp')];
    if (meta.video && !meta.script) wait.push(url(key, 'video.mp4', 'video/mp4'));
    else if (meta.dark && !meta.script) wait.push(url(key, 'image-dark.webp', 'image/webp'));
    return Promise.all(wait).then(function (u) {
      document.title = t.title + ' · shots';
      box.querySelector('h1').textContent = t.title;
      // 제목에 한자가 있으면 같은 도안의 일본어판 글꼴도 부른다. Noto Serif KR 에 없는 드문 한자가 다른 글꼴로 나오지 않게 한다.
      if (/[\u3400-\u9fff]/.test(t.title)) {
        var face = document.createElement('link');
        face.rel = 'stylesheet';
        face.href = 'https://fonts.googleapis.com/css2?family=Noto+Serif+JP:wght@700&display=swap';
        document.head.appendChild(face);
      }
      box.querySelector('.lock-when').textContent = ' · ' + meta.when;
      if (t.made) {
        var made = box.querySelector('.lock-made');
        made.querySelector('em').textContent = t.made;
        made.hidden = false;
      }
      var run = null;
      if (meta.script) {
        // 스크립트가 그리는 그림. 공개 작품과 같은 틀이다: 스크립트 이름(cube.js 면 cube)이 틀의 이름이 되고, 스크립트가 그 틀의 canvas 를 찾아 그린다.
        var c = document.createElement('canvas');
        c.setAttribute('role', 'img'); c.width = meta.w; c.height = meta.h; c.style.cssText = ar;
        c.setAttribute('aria-label', t.alt);
        fig.classList.add('drawn', meta.script.split('.')[0]);
        fig.appendChild(c);
        run = document.createElement('script');
        run.src = u[0];
      } else if (meta.video) {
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
      if (run) document.body.appendChild(run);   // 틀이 화면에 나온 뒤에 돌린다. 그래야 스크립트가 틀의 크기를 잰다
      if (t.note) {
        var note = box.querySelector('.note');
        note.querySelector('small').textContent = t.note;
        note.hidden = false;
      }
      box.querySelector('.text').innerHTML = t.html;
      form.hidden = true;
      shut.hidden = false;
    });
  }

  // bits: 열쇠 32바이트(를 주는 약속). typed: 방금 암호를 쳐 넣은 것인가, 기억해 둔 것을 꺼낸 것인가.
  function tryOpen(bits, typed) {
    msg.textContent = '';
    form.classList.add('busy');
    return Promise.resolve(bits).then(function (raw) {
      return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']).then(function (key) {
        return open(key, 'check', bytes(d.check)).then(function () { return { key: key, raw: raw }; });
      });
    }).then(function (r) {
      // 여기까지 오면 암호가 맞다. 이 탭에서는 다른 쪽으로 넘어가도 다시 묻지 않고, 기억하라고 했으면 이 기기에 남긴다.
      try { sessionStorage.setItem(NAME, text(r.raw)); if (typed && keep.checked) localStorage.setItem(NAME, text(r.raw)); } catch (e) {}
      return r.key;
    }, function () {
      if (!typed) forget();
      throw new Error('wrong');
    }).then(function (key) {
      if (listing) return list(key);
      return meta.then(function (buf) { return open(key, 'meta', buf); }).then(function (plain) { return show(parse(plain), key); });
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
  var meta = listing ? null : fetched(d.base, 'meta', d.v);
  if (meta) meta.catch(function () {});
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (field.value && !form.classList.contains('busy')) tryOpen(derive(field.value), true);
  });
  shut.querySelector('button').addEventListener('click', function () { forget(); location.reload(); });
  // 열었던 적이 있는 브라우저면 묻지 않고 연다. 기억해 둔 열쇠가 더는 맞지 않으면(암호를 바꿨으면) 지우고 다시 묻는다.
  var had = saved();
  if (had) tryOpen(new Promise(function (ok) { ok(bytes(had).buffer); }), false);
  else {
    form.hidden = false;
    if (listing) field.focus(); // 습작은 암호 칸뿐이라, 들어오자마자 칠 수 있게 한다
  }
})();
