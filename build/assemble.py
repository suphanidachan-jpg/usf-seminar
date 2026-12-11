#!/usr/bin/env python3
"""
สร้างหน้าขาย USF ฉบับพร้อมวาง Solid จาก src/salespage.html + รูปใน assets/
  - ฝังโลโก้ (จาก chana-logo-horizontal.svg) เป็น <symbol> logo-h / logo-i
  - ฝังรูป 9 รูป (duo, memorial, l1..l7) เป็น base64 → ไม่ต้องอัปโหลด Media Storage
ผลลัพธ์: dist/salespage-paste.txt  (ก็อปทั้งไฟล์ไปวางใน Solid Custom Code แล้ว Publish)

ดีไซน์ทางเลือก (src/variants/*.html, ไฟล์ที่ขึ้นต้นด้วย _ คือชิ้นส่วนที่ใช้ร่วมกัน):
  - <!--@include _x.html--> และ /*@include _x.js*/ ดึงชิ้นส่วนเข้ามา
  - <!--@media key ...--> บอกว่าหน้านั้นใช้รูป (assets/key.jpg) / คลิป (assets/clips/key.mp4) ไหนบ้าง → ฝังเฉพาะที่ใช้
ผลลัพธ์: dist/variants/<name>-paste.txt (วาง Solid) + dist/preview/<name>.html (ดับเบิลคลิกเปิดดูในเบราว์เซอร์)

วิธีรัน:  python3 build/assemble.py
"""
import base64, re, pathlib

ROOT   = pathlib.Path(__file__).resolve().parent.parent
SRC    = ROOT / "src" / "salespage.html"
ASSETS = ROOT / "assets"
OUT    = ROOT / "dist" / "salespage-paste.txt"

# ---- 1) โลโก้ จาก svg จริง ----
svg = (ASSETS / "chana-logo-horizontal.svg").read_text(encoding="utf-8")
inner = re.search(r"<svg[^>]*>(.*)</svg>", svg, re.S).group(1).replace('fill="#00274E"', 'fill="currentColor"')
logo_h = '<symbol id="logo-h" viewBox="-249.04 396.12 877.42 209.02">' + inner + '</symbol>'
paths = re.findall(r"<path\b[^>]*?/>", inner)
assert len(paths) >= 2, f"expected >=2 paths, got {len(paths)}"
logo_i = '<symbol id="logo-i" viewBox="37.04 119.79 645.54 327.16">' + "".join(paths[:2]) + '</symbol>'
anchor = '<svg width="0" height="0" style="position:absolute" aria-hidden="true">'

def add_logo(html):
    assert anchor in html, "ไม่พบจุดแทรกโลโก้ (hidden svg defs)"
    return html.replace(anchor, anchor + "\n  " + logo_h + "\n  " + logo_i, 1)

def b64(path):
    return base64.b64encode(path.read_bytes()).decode("ascii")

def media_js(img_keys, vid_keys=()):
    entries = [f'  {k}: "data:image/jpeg;base64,{b64(ASSETS / f"{k}.jpg")}"' for k in img_keys]
    js = ("\n<script>\n/* รูปฝังในโค้ดแล้ว ไม่ต้องอัปโหลด Media Storage */\n"
          "var USF_IMAGES = {\n" + ",\n".join(entries) + "\n};\n"
          "document.querySelectorAll('[data-usf-img]').forEach(function(im){"
          "var u=USF_IMAGES[im.getAttribute('data-usf-img')];if(u)im.src=u;});\n")
    if vid_keys:
        # blob URLs play on iOS Safari too, where long data: URLs for video do not
        vids = ",\n".join(f'  {k}: "{b64(ASSETS / "clips" / f"{k}.mp4")}"' for k in vid_keys)
        js += ("var USF_VIDEOS = {\n" + vids + "\n};\nvar usfBlob={};\n"
               "document.querySelectorAll('[data-usf-video]').forEach(function(v){var k=v.getAttribute('data-usf-video'),b=USF_VIDEOS[k];if(!b)return;"
               "if(!usfBlob[k]){var s=atob(b),u=new Uint8Array(s.length);for(var i=0;i<s.length;i++)u[i]=s.charCodeAt(i);"
               "usfBlob[k]=URL.createObjectURL(new Blob([u],{type:'video/mp4'}));}v.src=usfBlob[k];});\n")
    return js + "</script>\n"

def close_with(html, tail):
    assert html.rstrip().endswith("</div>"), "ไฟล์ต้องจบด้วย </div>"
    return html.rstrip()[:-6].rstrip() + "\n</div>" + tail

# ---- 2) หน้าขายหลัก ----
html = add_logo(SRC.read_text(encoding="utf-8"))
html = close_with(html, media_js(["duo", "memorial", "l1", "l2", "l3", "l4", "l5", "l6", "l7"]))
OUT.write_text(html, encoding="utf-8")

# ---- thankyou page: static (โลโก้ inline, ไม่มีรูป base64) → ก็อปเป็น paste file ตรงๆ ----
ty_out = ROOT / "dist" / "thankyou-paste.txt"
ty_out.write_text((ROOT / "src" / "thankyou.html").read_text(encoding="utf-8"), encoding="utf-8")

# ---- 3) ตรวจความถูกต้อง ----
def check(html, out):
    ok = all(base64.b64decode(m)[:2] == b"\xff\xd8"
             for m in re.findall(r"data:image/jpeg;base64,([A-Za-z0-9+/=]+)", html))
    nimg  = html.count("data:image/jpeg;base64,")
    has_h = 'id="logo-h"' in html
    has_i = 'id="logo-i"' in html
    print(f"OK -> {out}  ({out.stat().st_size:,} bytes)")
    print(f"   images={nimg}  logo-h={has_h}  logo-i={has_i}  jpeg_valid={ok}")
    assert ok

check(html, OUT)
print(f"OK -> {ty_out}  ({ty_out.stat().st_size:,} bytes)")

# ---- 4) ดีไซน์ทางเลือก ----
VAR = ROOT / "src" / "variants"
INC = re.compile(r"(?:<!--|/\*)@include ([\w.]+)(?:-->|\*/)")
PREVIEW = ('<!DOCTYPE html>\n<html lang="th"><head><meta charset="utf-8">'
           '<meta name="viewport" content="width=device-width,initial-scale=1"><title>{t}</title>'
           '<style>body{{margin:0}}</style></head><body>\n{b}\n</body></html>\n')
for src in sorted(VAR.glob("[!_]*.html")):
    html = src.read_text(encoding="utf-8")
    while INC.search(html):
        html = INC.sub(lambda m: (VAR / m.group(1)).read_text(encoding="utf-8").rstrip("\n"), html)
    keys = re.search(r"<!--@media ([^>]*)-->", html).group(1).split()
    html = re.sub(r"<!--@media [^>]*-->\n?", "", html)
    imgs = [k for k in keys if (ASSETS / f"{k}.jpg").exists()]
    vids = [k for k in keys if (ASSETS / "clips" / f"{k}.mp4").exists()]
    missing = set(keys) - set(imgs) - set(vids)
    assert not missing, f"{src.name}: ไม่พบไฟล์สื่อ {missing}"
    html = close_with(add_logo(html), media_js(imgs, vids))
    out = ROOT / "dist" / "variants" / f"{src.stem}-paste.txt"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(html, encoding="utf-8")
    check(html, out)
    print(f"   videos={len(vids)}")
    prev = ROOT / "dist" / "preview" / f"{src.stem}.html"
    prev.parent.mkdir(parents=True, exist_ok=True)
    prev.write_text(PREVIEW.format(t=f"USF · {src.stem}", b=html), encoding="utf-8")
