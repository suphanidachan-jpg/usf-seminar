#!/usr/bin/env python3
"""
สร้างหน้าขาย USF ฉบับพร้อมวาง Solid จาก src/salespage.html + รูปใน assets/
  - ฝังโลโก้ (จาก chana-logo-horizontal.svg) เป็น <symbol> logo-h / logo-i
  - ฝังรูป 9 รูป (duo, memorial, l1..l7) เป็น base64 → ไม่ต้องอัปโหลด Media Storage
ผลลัพธ์: dist/salespage-paste.txt  (ก็อปทั้งไฟล์ไปวางใน Solid Custom Code แล้ว Publish)

วิธีรัน:  python3 build/assemble.py
"""
import base64, re, pathlib

ROOT   = pathlib.Path(__file__).resolve().parent.parent
SRC    = ROOT / "src" / "salespage.html"
ASSETS = ROOT / "assets"
OUT    = ROOT / "dist" / "salespage-paste.txt"

html = SRC.read_text(encoding="utf-8")

# ---- 1) โลโก้ จาก svg จริง ----
svg = (ASSETS / "chana-logo-horizontal.svg").read_text(encoding="utf-8")
inner = re.search(r"<svg[^>]*>(.*)</svg>", svg, re.S).group(1).replace('fill="#00274E"', 'fill="currentColor"')
logo_h = '<symbol id="logo-h" viewBox="-249.04 396.12 877.42 209.02">' + inner + '</symbol>'
paths = re.findall(r"<path\b[^>]*?/>", inner)
assert len(paths) >= 2, f"expected >=2 paths, got {len(paths)}"
logo_i = '<symbol id="logo-i" viewBox="37.04 119.79 645.54 327.16">' + "".join(paths[:2]) + '</symbol>'

anchor = '<svg width="0" height="0" style="position:absolute" aria-hidden="true">'
assert anchor in html, "ไม่พบจุดแทรกโลโก้ (hidden svg defs)"
html = html.replace(anchor, anchor + "\n  " + logo_h + "\n  " + logo_i, 1)

# ---- 2) รูป base64 จาก assets ----
keys = ["duo", "memorial", "l1", "l2", "l3", "l4", "l5", "l6", "l7"]
entries = []
for k in keys:
    b64 = base64.b64encode((ASSETS / f"{k}.jpg").read_bytes()).decode("ascii")
    entries.append(f'  {k}: "data:image/jpeg;base64,{b64}"')
img_js = (
    "\n<script>\n/* รูปฝังในโค้ดแล้ว ไม่ต้องอัปโหลด Media Storage */\n"
    "var USF_IMAGES = {\n" + ",\n".join(entries) + "\n};\n"
    "document.querySelectorAll('[data-usf-img]').forEach(function(im){"
    "var u=USF_IMAGES[im.getAttribute('data-usf-img')];if(u)im.src=u;});\n</script>\n"
)
assert html.rstrip().endswith("</div>"), "ไฟล์ต้องจบด้วย </div>"
html = html.rstrip()[:-6].rstrip() + "\n</div>" + img_js

OUT.write_text(html, encoding="utf-8")

# ---- thankyou page: static (โลโก้ inline, ไม่มีรูป base64) → ก็อปเป็น paste file ตรงๆ ----
ty_out = ROOT / "dist" / "thankyou-paste.txt"
ty_out.write_text((ROOT / "src" / "thankyou.html").read_text(encoding="utf-8"), encoding="utf-8")

# ---- 3) ตรวจความถูกต้อง ----
ok = all(base64.b64decode(m)[:2] == b"\xff\xd8"
         for m in re.findall(r"data:image/jpeg;base64,([A-Za-z0-9+/=]+)", html))
nimg  = html.count("data:image/jpeg;base64,")
has_h = 'id="logo-h"' in html
has_i = 'id="logo-i"' in html
print(f"OK -> {OUT}  ({OUT.stat().st_size:,} bytes)")
print(f"   images={nimg}  logo-h={has_h}  logo-i={has_i}  jpeg_valid={ok}")
print(f"OK -> {ty_out}  ({ty_out.stat().st_size:,} bytes)")
