#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.10"
# dependencies = ["pillow>=11", "pillow-heif"]
# ///
"""sketches의 완성본(또는 사진 한 장)을 shots로 옮긴다.

  ./add.py ~/dev/sketches/works/2026-12-16-破鏡 pagyeong
  ./add.py ~/Pictures/IMG_0001.HEIC achim --title 아침 --kind 사진

폴더를 주면 폴더 이름에서 날짜를 떼고 남은 이름과 같은 이름의 이미지를 완성본으로 본다.
영문 제목은 작품 폴더의 notes.md에 적힌 '- 영문 제목:'에서 가져온다.
이미 있는 slug면 이미지와 크기, 영문 제목만 갈고, 글은 그대로 둔다.
"""
import argparse
import datetime
import hashlib
import io
import json
import re
import subprocess
import sys
import unicodedata
from pathlib import Path
from xml.sax.saxutils import escape

import pillow_heif
from PIL import Image, ImageCms, ImageOps

pillow_heif.register_heif_opener()
ROOT = Path(__file__).resolve().parent
RIGHTS = "https://nonasking.github.io/shots/rights/"
MADE = "이 그림은 내 스케치를 재료로 AI와 함께 다듬어 만들었다."
MADE_EN = "This picture was made from my sketch, refined together with an AI."
EXTS = {".png", ".jpg", ".jpeg", ".webp", ".tif", ".tiff", ".heic"}


def nfc(s):
    return unicodedata.normalize("NFC", s)


def pick(src):
    """(이미지 파일, 제목, 날짜)"""
    folder = src if src.is_dir() else src.parent
    m = re.match(r"(\d{4}-\d{2}-\d{2})-(.+)", nfc(folder.name))
    day = m[1] if m else None
    if not src.is_dir():
        return src, nfc(src.stem), day
    name = m[2] if m else nfc(src.name)
    found = [f for f in sorted(src.iterdir()) if f.suffix.lower() in EXTS and nfc(f.stem) == name]
    if not found:
        sys.exit(f"완성본이 없다: {src} 안에 '{name}.png' 같은 파일이 있어야 한다. 이미지 파일을 직접 줘도 된다.")
    return found[0], name, day


def english(src):
    """sketches의 notes.md에 적힌 영문 제목. 없음이면 빈 글, 미정이거나 적히지 않았으면 None."""
    notes = (src if src.is_dir() else src.parent) / "notes.md"
    m = re.search(r"^- 영문 제목:[ \t]*(.*)$", nfc(notes.read_text()), re.M) if notes.exists() else None
    if not m or not m[1].strip() or m[1].startswith("미정"):
        return None
    return "" if m[1].startswith("없음") else m[1].strip()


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


p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
p.add_argument("src", type=Path, help="sketches 작품 폴더 또는 이미지 파일")
p.add_argument("slug", help="주소가 되는 이름. 영문 제목의 로마자에 맞추고, 로마자가 없으면 제목의 독음을 로마자로 쓴다")
p.add_argument("--title")
p.add_argument("--title-en", help="영문판 제목. 없으면 작품 폴더의 notes.md에 적힌 것을 쓴다")
p.add_argument("--kind", choices=["그림", "사진"], default="그림")
p.add_argument("--date", help="YYYY-MM-DD. 없으면 폴더 이름의 날짜, 그것도 없으면 오늘")
p.add_argument("--full", action="store_true", help="원본 크기 그림(full.webp)도 싣는다. 작품 쪽의 그림을 누르면 열린다. 한 번 주면 index.md에 적혀서 다음부터는 안 줘도 된다")
a = p.parse_args()
if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", a.slug) or a.slug in ("assets", "rights"):
    sys.exit("slug는 영문 소문자, 숫자, 붙임표만 쓴다. assets와 rights는 쓸 수 없다.")

src = a.src.expanduser()
path, title, day = pick(src)
title_en = nfc(a.title_en) if a.title_en else english(src)
im = load(path)
out = ROOT / a.slug
out.mkdir(exist_ok=True)
page = out / "index.md"
text = page.read_text() if page.exists() else ""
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
video = movie(path, out / "video.mp4", title, year)
# 완성본 옆에 이름 끝에 -dark가 붙은 그림(구슬치기-dark.png)이 있으면 어두운 화면용이다. 같은 크기로 한 벌 더 만든다.
shade = next((f for f in path.parent.glob(f"*{path.suffix}") if nfc(f.stem) == nfc(path.stem) + "-dark"), None)
dark = b""
if shade:
    dim = load(shade)
    (out / "image-dark.webp").write_bytes(webp(fit(dim, 2400), 90, xmp))
    (out / "thumb-dark.webp").write_bytes(webp(fit(dim, 800), 82, xmp))
    dark = (out / "image-dark.webp").read_bytes()
# 가까이 봐야 보이는 것이 있는 작품은 원본 크기도 싣는다(--full, 또는 index.md의 full: true). 작품 쪽에는 여전히 image.webp가 걸리고, 누르면 이 그림이 열린다.
full = b""
if (a.full or re.search(r"^full: true$", text, re.M)) and max(im.size) > max(big.size):
    (out / "full.webp").write_bytes(webp(im, 90, xmp))
    full = (out / "full.webp").read_bytes()
v = hashlib.sha256((out / "image.webp").read_bytes() + video + dark + full).hexdigest()[:8]

if text:
    for key, val in (("w", big.width), ("h", big.height), ("v", f'"{v}"')):
        text = re.sub(rf"^{key}: .*$", f"{key}: {val}", text, count=1, flags=re.M)
    if video and not re.search(r"^video:", text, re.M):
        text = re.sub(r"^(v: .*)$", r"\1\nvideo: true", text, count=1, flags=re.M)
    if dark and not re.search(r"^dark:", text, re.M):
        text = re.sub(r"^(v: .*)$", r"\1\ndark: true", text, count=1, flags=re.M)
    if full and not re.search(r"^full:", text, re.M):
        text = re.sub(r"^(v: .*)$", r"\1\nfull: true", text, count=1, flags=re.M)
    page.write_text(text)
    en = out / "en.md"
    if title_en is not None and en.exists():
        line = f"title: {json.dumps(title_en or title, ensure_ascii=False)}"
        en.write_text(re.sub(r"^title: .*$", lambda _: line, en.read_text(), count=1, flags=re.M))
    print(f"이미지를 갈았다: {a.slug}/")
else:
    day = a.date or day or f"{now:%Y-%m-%d}"
    q = lambda s: json.dumps(s, ensure_ascii=False)
    page.write_text(f"""---
layout: work
title: {q(title)}
permalink: /{a.slug}/
lang: ko
date: {day} {now:%H:%M:%S} +0900
year: {year}
kind: {a.kind}
w: {big.width}
h: {big.height}
v: "{v}"
{"video: true" + chr(10) if video else ""}{"dark: true" + chr(10) if dark else ""}{"full: true" + chr(10) if full else ""}note: ""
alt: ""
made: {q(MADE if a.kind == "그림" else "")}
---
""")
    (out / "en.md").write_text(f"""---
layout: work
title: {q(title_en or title)}
permalink: /{a.slug}/en/
lang: en
note: ""
alt: ""
made: {q(MADE_EN if a.kind == "그림" else "")}
---
""")
    print(f"만들었다: {a.slug}/index.md, en.md (alt에 그림 설명을 적고, made가 사실과 맞는지 볼 것)")
if title_en is None:
    print("  영문 제목이 아직 없다. notes.md의 '- 영문 제목:'에 적고 다시 돌리면 들어간다.")
for f in ("image.webp", "thumb.webp", "og.jpg") + (("video.mp4",) if video else ()) + (("image-dark.webp", "thumb-dark.webp") if dark else ()):
    print(f"  {f} {(out / f).stat().st_size // 1024}KB")
