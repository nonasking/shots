#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.10"
# dependencies = ["pillow>=11", "pillow-heif", "cryptography", "markdown", "pyyaml"]
# ///
"""sketches의 완성본(또는 사진 한 장)을 shots로 옮긴다.

  ./add.py ~/dev/sketches/works/2026-12-16-破鏡 pagyeong
  ./add.py ~/Pictures/IMG_0001.HEIC achim --title 아침 --kind 사진
  ./add.py ~/dev/sketches/works/2026-12-17-포경 pogyeong --private   비공개로 올린다
  ./add.py pogyeong --public                                         이미 올린 작품을 공개로 되돌린다
  ./add.py pogyeong                                                  비공개 작품의 글을 고친 뒤 다시 잠근다
  ./add.py --rekey                                                   암호를 바꾼 뒤 비공개 작품을 모두 다시 잠근다
  ./add.py ~/dev/sketches/works/2026-12-28-접사 headshots --series   연작의 겉쪽을 만든다(목록에 걸리는 그림과, 연작에 든 작품이 늘어서는 쪽)
  ./add.py ~/dev/sketches/works/2026-12-28-접사/늪.png rot --in headshots   연작에 든 작품을 올린다

폴더를 주면 폴더 이름에서 날짜를 떼고 남은 이름과 같은 이름의 이미지를 완성본으로 본다.
그 이름의 이미지가 없고 '이름-1.png', '이름-2.png'처럼 번호가 붙은 이미지가 있으면 여러 쪽으로 된 작품이다(작품 쪽에서 넘겨 본다).
영문 제목은 작품 폴더의 notes.md에 적힌 '- 영문 제목:'에서 가져온다.
이미 있는 slug면 이미지와 크기, 영문 제목만 갈고, 글은 그대로 둔다.

비공개 작품은 그림과 글을 암호(.password)로 잠가 암호문만 <slug>/ 에 둔다. 사이트의 「습작」(/blanks/)에서 암호를 넣으면 모아 보인다. 잠그지 않은 원래 파일은
깃에 올라가지 않는 _private/<slug>/ 에 있고, 없으면 암호문에서 되살린다.
notes.md에 '- 게시: 비공개'가 적혀 있거나 --private을 주면 비공개가 되고, 공개로 되돌리는 것은 --public뿐이다.
"""
import argparse
import base64
import datetime
import functools
import hashlib
import hmac
import io
import json
import os
import re
import subprocess
import sys
import unicodedata
from pathlib import Path
from xml.sax.saxutils import escape

import markdown
import pillow_heif
import yaml
from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from PIL import Image, ImageCms, ImageOps

pillow_heif.register_heif_opener()
ROOT = Path(__file__).resolve().parent
PRIV = ROOT / "_private"  # 비공개 작품의 잠그지 않은 파일. 깃에 올라가지 않는다
KEYFILE = ROOT / ".password"  # 비공개 작품을 잠그는 암호 한 줄. 깃에 올라가지 않는다
LOCK = ROOT / "_data" / "lock.yml"  # 암호에서 열쇠를 뽑는 데 쓰는 소금과 반복 횟수, 암호가 맞는지 보는 확인값. 비밀이 아니고, 사이트가 읽는다
RESERVED = ("assets", "rights", "blanks")
ROUNDS = 600_000  # 암호에서 열쇠를 뽑는 PBKDF2 반복 횟수
RIGHTS = "https://nonasking.github.io/shots/rights/"
MADE = "이 그림은 내 스케치를 재료로 AI와 함께 다듬어 만들었다."
MADE_EN = "This picture was made from my sketch, refined together with an AI."
EXTS = {".png", ".jpg", ".jpeg", ".webp", ".tif", ".tiff", ".heic"}


def nfc(s):
    return unicodedata.normalize("NFC", s)


def pick(src):
    """(이미지 파일들, 제목, 날짜). 이미지가 둘 이상이면 여러 쪽으로 된 작품이고, 첫 장이 목록과 링크 미리보기에 나온다."""
    folder = src if src.is_dir() else src.parent
    m = re.match(r"(\d{4}-\d{2}-\d{2})-(.+)", nfc(folder.name))
    day = m[1] if m else None
    if not src.is_dir():
        return [src], nfc(src.stem), day
    name = m[2] if m else nfc(src.name)
    found = [f for f in sorted(src.iterdir()) if f.suffix.lower() in EXTS and nfc(f.stem) == name]
    if found:
        return found[:1], name, day
    # 여러 쪽: '이름-1.png', '이름-2.png', ... 1부터 빠짐없이 있어야 한다.
    leaf = {}
    for f in sorted(src.iterdir()):
        m = re.fullmatch(re.escape(name) + r"-(\d+)", nfc(f.stem)) if f.suffix.lower() in EXTS else None
        if m:
            leaf.setdefault(int(m[1]), f)
    if not leaf:
        sys.exit(f"완성본이 없다: {src} 안에 '{name}.png' 같은 파일이 있어야 한다(여러 쪽이면 '{name}-1.png'부터). 이미지 파일을 직접 줘도 된다.")
    if sorted(leaf) != list(range(1, len(leaf) + 1)):
        sys.exit(f"쪽 번호가 1부터 이어지지 않는다: {sorted(leaf)}")
    return [leaf[k] for k in sorted(leaf)], name, day


def english(src):
    """sketches의 notes.md에 적힌 영문 제목. 없음이면 빈 글, 미정이거나 적히지 않았으면 None."""
    notes = (src if src.is_dir() else src.parent) / "notes.md"
    # 연작 폴더에서 낱장을 직접 준 것(접사 폴더의 늪.png)이면 notes.md의 영문 제목은 연작의 것이지 이 그림의 것이 아니다.
    if not src.is_dir() and re.match(r"\d{4}-\d{2}-\d{2}-(.+)", nfc(src.parent.name)) and nfc(src.stem) != re.match(r"\d{4}-\d{2}-\d{2}-(.+)", nfc(src.parent.name))[1]:
        return None
    m = re.search(r"^- 영문 제목:[ \t]*(.*)$", nfc(notes.read_text()), re.M) if notes.exists() else None
    if not m or not m[1].strip() or m[1].startswith("미정"):
        return None
    return "" if m[1].startswith("없음") else m[1].strip()


def posting(src):
    """sketches의 notes.md에 적힌 '- 게시:'. 비공개, 공개, 적히지 않았으면 None."""
    notes = (src if src.is_dir() else src.parent) / "notes.md"
    m = re.search(r"^- 게시:[ \t]*(비공개|공개)", nfc(notes.read_text()), re.M) if notes.exists() else None
    return m[1] if m else None


def load(path):
    """똑바로 세우고 sRGB로 바꾼다. 새로 그린 픽셀만 남으므로 위치 정보 같은 메타데이터는 따라오지 않는다."""
    im = ImageOps.exif_transpose(Image.open(path))
    icc = im.info.get("icc_profile")
    if im.mode in ("RGBA", "LA", "P"):
        im = im.convert("RGBA")
        bg = Image.new("RGBA", im.size, "white")
        im = Image.alpha_composite(bg, im).convert("RGB")
    if icc:
        try:
            im = ImageCms.profileToProfile(im, ImageCms.ImageCmsProfile(io.BytesIO(icc)),
                                           ImageCms.createProfile("sRGB"), outputMode="RGB")
        except ImageCms.PyCMSError:
            print("색 프로파일을 읽지 못해 그대로 둔다.", file=sys.stderr)
    im = im.convert("RGB")
    clean = Image.new("RGB", im.size)
    clean.paste(im)
    return clean


def fit(im, side):
    im = im.copy()
    im.thumbnail((side, side), Image.LANCZOS)
    return im


def rights(title, year):
    """이미지 파일에 써 넣을 저작권 정보(IPTC 항목을 담은 XMP). 구글 이미지 검색이 읽는다."""
    return f"""<?xpacket begin="\ufeff" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
<rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:photoshop="http://ns.adobe.com/photoshop/1.0/" xmlns:xmpRights="http://ns.adobe.com/xap/1.0/rights/" xmlns:plus="http://ns.useplus.org/ldf/xmp/1.0/">
<dc:title><rdf:Alt><rdf:li xml:lang="x-default">{escape(title)}</rdf:li></rdf:Alt></dc:title>
<dc:creator><rdf:Seq><rdf:li>nonasking</rdf:li></rdf:Seq></dc:creator>
<dc:rights><rdf:Alt><rdf:li xml:lang="x-default">© {year} nonasking</rdf:li></rdf:Alt></dc:rights>
<photoshop:Credit>nonasking</photoshop:Credit>
<xmpRights:Marked>True</xmpRights:Marked>
<xmpRights:WebStatement>{RIGHTS}</xmpRights:WebStatement>
<plus:Licensor><rdf:Seq><rdf:li rdf:parseType="Resource"><plus:LicensorName>nonasking</plus:LicensorName><plus:LicensorURL>{RIGHTS}</plus:LicensorURL></rdf:li></rdf:Seq></plus:Licensor>
</rdf:Description></rdf:RDF></x:xmpmeta>
<?xpacket end="w"?>""".encode()


def movie(path, out, title, year):
    """완성본과 이름이 같은 mp4가 있으면 움직이는 그림이다. 화질은 그대로 두고 메타데이터만 간다. 소리는 싣지 않는다."""
    src = path.with_suffix(".mp4")
    if not src.exists():
        return b""
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", src, "-map", "0:v:0", "-c", "copy", "-map_metadata", "-1",
                    "-metadata", f"title={title}", "-metadata", "artist=nonasking",
                    "-metadata", f"copyright=© {year} nonasking. {RIGHTS}", "-movflags", "+faststart", out], check=True)
    return out.read_bytes()


def webp(im, quality, xmp):
    """선과 면으로 된 그림은 무손실이 더 작다. 둘 다 만들어 작은 쪽을 쓴다."""
    out = []
    for opt in ({"lossless": True}, {"quality": quality}):
        b = io.BytesIO()
        im.save(b, "WEBP", method=6, xmp=xmp, **opt)
        out.append(b.getvalue())
    return min(out, key=len)


def password():
    pw = nfc(os.environ.get("SHOTS_PASSWORD") or (KEYFILE.read_text() if KEYFILE.exists() else "")).strip()
    if not pw:
        sys.exit("비공개 그림을 잠글 암호가 없다. shots/.password 에 암호를 한 줄 적는다(깃에는 올라가지 않는다).\n"
                 "암호문은 공개 저장소에 계속 남으므로 낱말 여러 개를 이은 긴 암호를 쓴다.")
    return pw


def forge(salt, rounds=ROUNDS):
    return hashlib.pbkdf2_hmac("sha256", password().encode(), salt, rounds)


@functools.lru_cache
def master():
    """사이트의 열쇠. 비공개 작품 전부가 이 열쇠 하나로 잠기므로, 「습작」에서 암호를 한 번 넣으면 모두 열린다.
    소금과 반복 횟수, 암호가 맞는지 보는 확인값은 _data/lock.yml에 있고, 없으면 지금 암호로 만든다.
    암호가 그때와 다르면 멈춘다. 그대로 잠그면 작품마다 열쇠가 달라져 한 번에 열리지 않는다."""
    if LOCK.exists():
        d = yaml.safe_load(LOCK.read_text())
        key = forge(base64.b64decode(d["salt"]), d["rounds"])
        blob = base64.b64decode(d["check"])
        try:
            AESGCM(key).decrypt(blob[:12], blob[12:], b"check")
        except InvalidTag:
            sys.exit("암호가 잠글 때와 다르다. 암호를 바꾼 것이면 ./add.py --rekey 로 비공개 작품을 모두 다시 잠근다.")
        return key
    salt = os.urandom(16)
    key = forge(salt)
    LOCK.parent.mkdir(exist_ok=True)
    LOCK.write_text(f'''# add.py가 만든다. 손으로 고치지 않는다. 암호를 바꾸면 ./add.py --rekey
salt: "{base64.b64encode(salt).decode()}"
rounds: {ROUNDS}
check: "{base64.b64encode(lock(key, "check", b"shots")).decode()}"
''')
    return key


def lock(key, name, data):
    """AES-256-GCM. 앞 12바이트가 nonce다. nonce를 내용에서 뽑으므로 같은 파일은 같은 암호문이 되고, 글만 고쳐 다시 잠가도 그림의 암호문은 깃에서 바뀌지 않는다."""
    nonce = hmac.new(hmac.new(key, b"nonce", "sha256").digest(), name.encode() + b"\0" + data, "sha256").digest()[:12]
    return nonce + AESGCM(key).encrypt(nonce, data, name.encode())


def unlock(key, name, blob):
    try:
        return AESGCM(key).decrypt(blob[:12], blob[12:], name.encode())
    except InvalidTag:
        sys.exit(f"암호가 잠글 때와 달라 풀지 못했다: {name}")


def sealed(slug):
    f = ROOT / slug / "index.md"
    return f.exists() and bool(re.search(r"^private: true$", f.read_text(), re.M))


def restore(slug):
    """잠긴 작품의 원래 파일을 _private/<slug>/ 에 되살린다. 이미 있으면 그쪽이 작업본이므로 건드리지 않는다."""
    prv = PRIV / slug
    if (prv / "index.md").exists():
        return
    # 작품마다 소금을 따로 두던 때에 잠근 것은 빈 쪽에 적힌 소금으로 푼다.
    old = (ROOT / slug / "index.md").read_text()
    m = re.search(r'^salt: "(.+)"$', old, re.M)
    key = forge(base64.b64decode(m[1]), int(re.search(r"^rounds: (\d+)$", old, re.M)[1])) if m else master()
    files = {f.name[:-4]: unlock(key, f.name[:-4], f.read_bytes()) for f in sorted((ROOT / slug).glob("*.enc")) if f.name != "meta.enc"}
    prv.mkdir(parents=True, exist_ok=True)
    for name, data in files.items():
        (prv / name).write_bytes(data)
    print(f"암호문에서 되살렸다: _private/{slug}/")


def front(text):
    m = re.match(r"---\n(.*?)\n---\n?(.*)", text, re.S)
    return yaml.load(m[1], Loader=yaml.BaseLoader), m[2]


def seal(slug):
    """_private/<slug>/ 의 파일을 모두 잠가 <slug>/ 에 둔다. 작품 쪽과 「습작」 목록이 읽을 것(제목, 설명, 글, 크기, 날짜)은 meta.enc에 따로 담는다.
    잠기지 않은 채 남는 것은 주소와, 잠긴 그림이 있다는 사실뿐이다."""
    prv, pub = PRIV / slug, ROOT / slug
    if not sealed(slug) and (pub / "index.md").exists():
        sys.exit(f"{slug}/ 에 잠기지 않은 작품이 있다.")
    key = master()
    files = {f.name: f.read_bytes() for f in sorted(prv.iterdir()) if f.is_file() and not f.name.startswith(".")}
    sides = {"ko": front(files["index.md"].decode())}
    if "en.md" in files:
        sides["en"] = front(files["en.md"].decode())
    ko = sides["ko"][0]
    meta = {"w": int(ko["w"]), "h": int(ko["h"]), "when": ko["date"][:7], "date": ko["date"], "pages": int(ko.get("pages", 1)),
            **{k: ko.get(k) == "true" for k in ("video", "dark", "full")}}
    # 스크립트가 그리는 그림: 스크립트도 다른 파일처럼 잠겨 올라가고, 작품 쪽은 이 이름으로 찾아 풀어서 돌린다.
    if ko.get("script"):
        if ko["script"] not in files:
            sys.exit(f"index.md에 적힌 스크립트가 없다: _private/{slug}/{ko['script']}")
        meta["script"] = ko["script"]
    for lang, (fm, body) in sides.items():
        meta[lang] = {"title": fm.get("title", ""), "alt": fm.get("alt", ""), "alts": fm.get("alts") or [], "made": fm.get("made", ""), "note": fm.get("note", ""),
                      "html": markdown.markdown(body, extensions=["extra", "smarty"]) if body.strip() else ""}
    out = {name + ".enc": lock(key, name, data) for name, data in files.items()}
    out["meta.enc"] = lock(key, "meta", json.dumps(meta, ensure_ascii=False, sort_keys=True).encode())
    v = hashlib.sha256(b"".join(out[n] for n in sorted(out))).hexdigest()[:8]
    for lang, (fm, _) in sides.items():
        en = lang == "en"
        moved = fm.get("redirect_from")
        out["en.md" if en else "index.md"] = f"""---
layout: work
title: "{"Private" if en else "비공개"}"
permalink: /{slug}/{"en/" if en else ""}
{"redirect_from: " + json.dumps(moved) + chr(10) if moved else ""}lang: {lang}
private: true
sitemap: false
{"" if en else f'v: "{v}"{chr(10)}'}---
""".encode()
    pub.mkdir(exist_ok=True)
    for f in pub.iterdir():
        if f.is_file() and f.name not in out:
            f.unlink()
    for name, data in out.items():
        if not (pub / name).exists() or (pub / name).read_bytes() != data:
            (pub / name).write_bytes(data)
    return sum(len(data) for name, data in out.items() if name.endswith(".enc"))


def arrange(slug, private, was):
    """잠그지 않은 파일이 있을 폴더를 돌려준다. 공개면 <slug>/, 비공개면 _private/<slug>/. 공개 여부가 바뀌면 파일을 그쪽으로 옮긴다."""
    pub, prv = ROOT / slug, PRIV / slug
    if was:
        restore(slug)
    elif prv.exists() and (pub / "index.md").exists():
        sys.exit(f"{slug}/ 는 공개 작품인데 _private/{slug}/ 도 있다. 어느 쪽이 맞는지 보고 하나를 치운다.")
    if was == private:
        return prv if private else pub
    src, dst = (pub, prv) if private else (prv, pub)
    if not private:
        for f in pub.iterdir():
            if f.is_file():
                f.unlink()
    if src.exists():
        dst.mkdir(parents=True, exist_ok=True)
        for f in src.iterdir():
            if f.is_file() and f.name != ".DS_Store":
                f.rename(dst / f.name)
    if not private:
        for f in prv.iterdir():
            f.unlink()
        prv.rmdir()
    return dst


p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
p.add_argument("names", nargs="*", metavar="[src] slug", help="src는 sketches 작품 폴더 또는 이미지 파일. 이미 올린 작품의 공개 여부만 바꾸거나 비공개 작품을 다시 잠글 때는 주지 않는다. "
               "slug는 주소가 되는 이름. 영문 제목의 로마자에 맞추고, 로마자가 없으면 제목의 독음을 로마자로 쓴다")
p.add_argument("--rekey", action="store_true", help=".password의 암호를 바꾼 뒤에 준다. 비공개 작품을 모두 새 암호로 다시 잠근다. src와 slug는 주지 않는다")
p.add_argument("--title")
p.add_argument("--title-en", help="영문판 제목. 없으면 작품 폴더의 notes.md에 적힌 것을 쓴다")
p.add_argument("--kind", choices=["그림", "사진"], default="그림")
p.add_argument("--date", help="YYYY-MM-DD. 없으면 폴더 이름의 날짜, 그것도 없으면 오늘")
p.add_argument("--full", action="store_true", help="원본 크기 그림(full.webp)도 싣는다. 작품 쪽의 그림을 누르면 열린다. 한 번 주면 index.md에 적혀서 다음부터는 안 줘도 된다")
g = p.add_mutually_exclusive_group()
p.add_argument("--series", action="store_true", help="연작의 겉쪽을 만든다. 목록에는 이 그림이 걸리고, 들어가면 그 연작에 든 작품이 늘어선다. 처음 만들 때만 준다")
p.add_argument("--in", dest="within", metavar="SLUG", help="이 작품이 든 연작의 slug. 목록에는 작품 대신 연작의 겉쪽이 나오고, 작품은 그 안에서 보인다. 한 번 주면 index.md에 적혀서 다음부터는 안 줘도 된다")
g.add_argument("--private", action="store_true", help="비공개로 올린다. 암호를 넣어야 보이고 목록에는 나오지 않는다. notes.md에 '- 게시: 비공개'가 적혀 있으면 안 줘도 된다. 한 번 비공개가 되면 다음부터는 안 줘도 된다")
g.add_argument("--public", action="store_true", help="비공개 작품을 공개로 되돌린다")
a = p.parse_args()
if a.rekey:
    if a.names:
        p.error("--rekey에는 src와 slug를 주지 않는다")
    locked = sorted(f.parent.name for f in ROOT.glob("*/index.md") if sealed(f.parent.name))
    lost = [s for s in locked if not (PRIV / s / "index.md").exists()]
    if lost:
        sys.exit(f"잠그지 않은 파일이 _private/ 에 없는 작품이 있다: {', '.join(lost)}\n.password에 옛 암호를 적고 ./add.py <slug> 로 하나씩 되살린 다음, 새 암호를 적고 다시 한다.")
    password()
    LOCK.unlink(missing_ok=True)
    for s in locked:
        seal(s)
    master()
    print(f"지금 암호로 다시 잠갔다: {', '.join(locked) or '비공개 작품은 아직 없다'}. 옛 암호문은 깃 기록에 남는다.")
    sys.exit()
if len(a.names) not in (1, 2):
    p.error("slug를 준다. 새로 올리거나 이미지를 갈 때는 src도 함께 준다")
a.slug, a.src = a.names[-1], Path(a.names[0]) if len(a.names) == 2 else None
if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", a.slug) or a.slug in RESERVED:
    sys.exit(f"slug는 영문 소문자, 숫자, 붙임표만 쓴다. {', '.join(RESERVED)}는 쓸 수 없다.")

if a.series and (a.private or a.within):
    sys.exit("연작의 겉쪽(--series)은 비공개로 올리거나 다른 연작에 넣을 수 없다.")
if a.within and not (ROOT / a.within / "index.md").exists():
    sys.exit(f"연작이 없다: {a.within}/. 겉쪽부터 --series 로 만든다.")

# 움직이기 전에 틀릴 수 있는 것부터 본다: 완성본, 공개 여부, 암호.
src = a.src.expanduser() if a.src else None
was = sealed(a.slug)
there = (ROOT / a.slug / "index.md").exists()
if not src and not there:
    sys.exit(f"작품이 없다: {a.slug}/. 새로 올리려면 작품 폴더나 이미지 파일을 함께 준다.")
if src:
    paths, title, day = pick(src)
    path = paths[0]
    title_en = nfc(a.title_en) if a.title_en else english(src)
    ims = [load(f) for f in paths]
    im = ims[0]
said = posting(src) if src else None
# 한쪽이라도 비공개라고 하면 비공개다. 공개로 되돌리는 것은 --public뿐이고, notes.md가 비공개라고 하는 동안에는 되돌리지 않는다.
if a.public and said == "비공개":
    sys.exit("notes.md에 '- 게시: 비공개'라고 적혀 있다. 공개로 되돌리려면 그 줄을 먼저 고친다.")
private = not a.public and (a.private or said == "비공개" or was)
if not src and private == was and not private:
    sys.exit(f"{a.slug}는 공개 작품이다. 바꿀 것이 없다.")
if private or was:
    master()
if private and not was and there and re.search(r"^script: marbles\.js$", (ROOT / a.slug / "index.md").read_text(), re.M):
    sys.exit("단추가 달린 틀로 나오는 그림(marbles.js)은 비공개로 돌릴 수 없다. 잠긴 작품 쪽에는 그 틀이 없다.")

out = arrange(a.slug, private, was)
where = f"_private/{a.slug}" if private else a.slug
page = out / "index.md"
text = page.read_text() if page.exists() else ""
if src:
    out.mkdir(parents=True, exist_ok=True)
    now = datetime.datetime.now()
    # 이미 게시한 작품이면 제목과 공표 연도는 index.md에 적힌 것을 따른다.
    m = re.search(r"^year: (\d{4})$", text, re.M)
    year = int(m[1]) if m else now.year
    m = re.search(r'^title: (".*")$', text, re.M)
    title = json.loads(m[1]) if m else nfc(a.title or title)

    big = fit(im, 2400)
    xmp = rights(title, year)
    (out / "image.webp").write_bytes(webp(big, 90, xmp))
    (out / "thumb.webp").write_bytes(webp(fit(im, 800), 82, xmp))
    fit(im, 1200).save(out / "og.jpg", quality=85, optimize=True, xmp=xmp)
    # 여러 쪽으로 된 작품: 둘째 쪽부터 image-2.webp, image-3.webp, ... 목록과 링크 미리보기에는 첫 쪽이 나온다.
    more = [f"image-{k}.webp" for k in range(2, len(ims) + 1)]
    for name, leaf in zip(more, ims[1:]):
        (out / name).write_bytes(webp(fit(leaf, 2400), 90, xmp))
    for f in out.glob("image-*.webp"):
        if re.fullmatch(r"image-\d+\.webp", f.name) and f.name not in more:
            f.unlink()
    video = movie(path, out / "video.mp4", title, year) if not more else b""
    # 완성본 옆에 이름 끝에 -dark가 붙은 그림(구슬치기-dark.png)이 있으면 어두운 화면용이다. 같은 크기로 한 벌 더 만든다.
    # 여러 쪽으로 된 작품에는 어두운 화면용 그림, 원본 크기 그림, 움직이는 그림이 없다.
    shade = None if more else next((f for f in path.parent.glob(f"*{path.suffix}") if nfc(f.stem) == nfc(path.stem) + "-dark"), None)
    dark = b""
    if shade:
        dim = load(shade)
        (out / "image-dark.webp").write_bytes(webp(fit(dim, 2400), 90, xmp))
        (out / "thumb-dark.webp").write_bytes(webp(fit(dim, 800), 82, xmp))
        dark = (out / "image-dark.webp").read_bytes()
    # 가까이 봐야 보이는 것이 있는 작품은 원본 크기도 싣는다(--full, 또는 index.md의 full: true). 작품 쪽에는 여전히 image.webp가 걸리고, 누르면 이 그림이 열린다.
    full = b""
    if not more and (a.full or re.search(r"^full: true$", text, re.M)) and max(im.size) > max(big.size):
        (out / "full.webp").write_bytes(webp(im, 90, xmp))
        full = (out / "full.webp").read_bytes()
    v = hashlib.sha256((out / "image.webp").read_bytes() + b"".join((out / f).read_bytes() for f in more) + video + dark + full).hexdigest()[:8]
    pages = f"pages: {len(ims)}" if more else ""

    if text:
        for key, val in (("w", big.width), ("h", big.height), ("v", f'"{v}"')):
            text = re.sub(rf"^{key}: .*$", f"{key}: {val}", text, count=1, flags=re.M)
        text = re.sub(r"^pages: .*\n", "", text, flags=re.M)
        if pages:
            text = re.sub(r"^(v: .*)$", rf"\1\n{pages}", text, count=1, flags=re.M)
        if video and not re.search(r"^video:", text, re.M):
            text = re.sub(r"^(v: .*)$", r"\1\nvideo: true", text, count=1, flags=re.M)
        if dark and not re.search(r"^dark:", text, re.M):
            text = re.sub(r"^(v: .*)$", r"\1\ndark: true", text, count=1, flags=re.M)
        if full and not re.search(r"^full:", text, re.M):
            text = re.sub(r"^(v: .*)$", r"\1\nfull: true", text, count=1, flags=re.M)
        if a.within and not re.search(r"^series:", text, re.M):
            text = re.sub(r"^(v: .*)$", rf"\1\nseries: {a.within}", text, count=1, flags=re.M)
        page.write_text(text)
        en = out / "en.md"
        if title_en is not None and en.exists():
            line = f"title: {json.dumps(title_en or title, ensure_ascii=False)}"
            en.write_text(re.sub(r"^title: .*$", lambda _: line, en.read_text(), count=1, flags=re.M))
        print(f"이미지를 갈았다: {where}/")
    else:
        day = a.date or day or f"{now:%Y-%m-%d}"
        q = lambda s: json.dumps(s, ensure_ascii=False)
        page.write_text(f"""---
layout: {"series" if a.series else "work"}
title: {q(title)}
permalink: /{a.slug}/
lang: ko
date: {day} {now:%H:%M:%S} +0900
year: {year}
kind: {a.kind}
w: {big.width}
h: {big.height}
v: "{v}"
{pages + chr(10) if pages else ""}{"video: true" + chr(10) if video else ""}{"dark: true" + chr(10) if dark else ""}{"full: true" + chr(10) if full else ""}{"series: " + a.within + chr(10) if a.within else ""}note: ""
alt: ""
{"alts: " + json.dumps([""] * len(ims)) + chr(10) if pages else ""}made: {q(MADE if a.kind == "그림" and not a.series else "")}
---
""")
        (out / "en.md").write_text(f"""---
layout: {"series" if a.series else "work"}
title: {q(title_en or title)}
permalink: /{a.slug}/en/
lang: en
note: ""
alt: ""
{"alts: " + json.dumps([""] * len(ims)) + chr(10) if pages else ""}made: {q(MADE_EN if a.kind == "그림" and not a.series else "")}
---
""")
        print(f"만들었다: {where}/index.md, en.md (alt에 그림 설명을 적고, made가 사실과 맞는지 볼 것)" + (" 쪽마다의 설명은 alts에 차례로 적는다." if pages else ""))
    if title_en is None:
        print("  영문 제목이 아직 없다. notes.md의 '- 영문 제목:'에 적고 다시 돌리면 들어간다.")
    for f in ("image.webp", *more, "thumb.webp", "og.jpg") + (("video.mp4",) if video else ()) + (("image-dark.webp", "thumb-dark.webp") if dark else ()):
        print(f"  {f} {(out / f).stat().st_size // 1024}KB")

if private:
    size = seal(a.slug)
    print(f"잠갔다: {a.slug}/ (암호문 {size // 1024}KB). 글은 _private/{a.slug}/ 에서 고치고, 고친 뒤에는 ./add.py {a.slug} 로 다시 잠근다.")
    if not was and there:
        print("  공개였던 작품을 비공개로 바꿨다. 이미 올라갔던 그림은 깃 기록에 남아 있다.")
    if said == "공개":
        print("  notes.md에는 '- 게시: 공개'라고 적혀 있지만 비공개로 올라가 있어 그대로 둔다. 공개로 되돌리려면 --public을 준다.")
elif was:
    print(f"공개로 되돌렸다: {a.slug}/. main에 올리면 누구나 본다.")
