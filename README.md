# Ultimate Success Formula Seminar (USF) — Sales Page + Backend

หน้าขาย + หน้าขอบคุณ + หลังบ้าน (Google Sheet) ของสัมมนา **Ultimate Success Formula** (24 ม.ค. 2570)
ของ Chana Consultant — วางบน **Solid / GoHighLevel** (Custom HTML/JS)

## Flow ของระบบ

```
ลูกค้ากรอกฟอร์มในหน้าขาย
   │  (POST → Apps Script)
   ▼
Google Sheet  ← สตาฟเปิดดูลิสต์ + โทรคอนเฟิมได้ทันที
   │
   ├─ จ่ายเงิน → ไป Stripe (บัตร/โอน) → Stripe webhook → มาร์ค "จ่ายแล้ว" อัตโนมัติ
   └─ โค้ดฟรี  → ขึ้นหน้าสำเร็จ + ปุ่มเข้ากลุ่ม LINE OpenChat
```

## โครงไฟล์

```
src/                       ← ไฟล์ที่ "แก้"
  salespage.html             หน้าขาย (แก้เนื้อหา/โค้ด/ราคา/โปรโมโค้ด ที่นี่)
  thankyou.html              หน้าขอบคุณหลังจ่าย (แก้ได้ตรงๆ — วาง Solid ได้เลย)
  USF_AppsScript.gs          หลังบ้าน (เขียนลงชีต + freecount + Stripe webhook)
assets/                    ← รูป + โลโก้ (duo, memorial, l1–l7, chana-logo-horizontal.svg)
build/
  assemble.py                สคริปต์รวมรูป/โลโก้ฝังเป็น base64 → dist/
dist/                      ← ไฟล์ "พร้อมวาง" Solid (อย่าแก้ตรงนี้ — มันถูกสร้างใหม่ทุกครั้งที่ build)
  salespage-paste.txt
  thankyou-paste.txt
```

## วิธีแก้ + เอาขึ้นจริง

### หน้าขาย (salespage)
1. แก้เนื้อหา/โค้ดใน **`src/salespage.html`**
2. build (รวมรูป+โลโก้ฝังในโค้ด):
   ```bash
   python3 build/assemble.py
   ```
3. ก็อป **`dist/salespage-paste.txt`** ทั้งไฟล์ → วางใน Solid (Custom HTML/JS element ของเพจ USF) → **Save + Publish**

> รูปทั้ง 9 ฝังเป็น base64 ในไฟล์แล้ว → **ไม่ต้องอัปโหลด Media Storage**

### หน้าขอบคุณ (thankyou)
- แก้ **`src/thankyou.html`** → ก็อปทั้งไฟล์วางใน Solid (เพจใหม่ เช่น `/usf-welcome`) → Publish
- ตั้งให้เป็นปลายทาง **Stripe success URL** (After payment → Redirect) ของลิงก์จ่ายทุกตัว

### หลังบ้าน (Apps Script)
1. เปิด Google Sheet → **Extensions → Apps Script** → วาง `src/USF_AppsScript.gs` → Save
2. **Deploy → New deployment → Web app** (Execute as: Me · Who has access: Anyone)
3. ก็อป Web app URL (`.../exec`) ไปใส่ `USF_ENDPOINT` ใน `src/salespage.html`
4. **Stripe Webhook:** Stripe → Developers → Webhooks → Add endpoint = URL เดียวกัน · events `checkout.session.completed`, `checkout.session.async_payment_succeeded`

## จุดตั้งค่าสำคัญ (แก้ที่ `src/salespage.html` — ค้นหาด้วยชื่อตัวแปร)

| ตัวแปร | คืออะไร |
|--------|---------|
| `USF_ENDPOINT` | URL ของ Apps Script (`.../exec`) ที่ฟอร์มส่งข้อมูลไป |
| `USF_LINE` | ลิงก์กลุ่ม LINE OpenChat (สำหรับคนจ่าย/โค้ดฟรี) |
| `USF_PRICE` | 4 ลิงก์ Stripe + ราคา (ปกติ/รวมภาษี × เต็ม/โปร) |
| `USF_CODES` | โปรโมโค้ด: `free` = ฟรี, `promo` = 4,950, `special` = 5,950 (เฉพาะ `_core.js` · ต้องใส่ลิงก์ Stripe ราคา 5,950 ใน `USF_PRICE.special` ก่อน โค้ดถึงจะใช้ได้) |

ใน `src/USF_AppsScript.gs`:

| ตัวแปร | คืออะไร |
|--------|---------|
| `SHEET_ID` | ID ของ Google Sheet ที่เก็บรายชื่อ |
| `FREE_CODES` | โค้ดฟรี + โควตา (`null` = ไม่จำกัด) — ต้องตรงกับหน้าเว็บ |

## ดีไซน์ทางเลือก 3 แบบ (src/variants/)

| ไฟล์ | แนวคิด |
|------|--------|
| `a-stage.html` | เวที: พื้นกรมท่าเข้ม สปอตไลต์เปิดบนคลิปจริงตอนทั้งห้องลุกขึ้นปรบมือ สมการสว่างทีละตัวตามการเลื่อน |
| `b-archive.html` | บันทึก 15 ปี: ภาพพิมพ์ขาวดำซ้อนกันกดสลับได้ เส้นเวลาลากตามการอ่าน ค่าเข้าร่วมเป็นตั๋วที่นั่ง |
| `c-equation.html` | สมการ: Goal + Habits + Time × Sales ตัวใหญ่กดได้ ติ๊กปัญหาแล้วตัวในสมการสว่าง แท็บ 4 เสาหลัก |

- ไฟล์ที่ขึ้นต้นด้วย `_` ใช้ร่วมกันทุกแบบ: `_data.js` (เนื้อหา/ข้อความทั้งหมด), `_core.js` (ฟอร์ม ราคา Stripe โปรโมโค้ด — ชุดเดียวกับหน้าขายหลัก), `_form.html`, `_base.html`, `_sprite.html` (ไอคอน)
- `python3 build/assemble.py` → `dist/variants/<ชื่อ>-paste.txt` (วาง Solid) และ `dist/preview/<ชื่อ>.html` (ดับเบิลคลิกเปิดดู)
- คลิปตัดเฉพาะช่วงสำคัญจาก `/media` อยู่ใน `assets/clips/` (arrival, handover, message) ฝังในไฟล์เหมือนรูป → ไฟล์วางมีขนาด ~2–2.7 MB

## หมายเหตุ
- ราคารวมภาษี = ราคาฐาน × 1.04 (VAT 7% − หัก ณ ที่จ่าย 3%)
- Stripe ออกใบกำกับภาษีไทยอัตโนมัติไม่ได้ → เก็บข้อมูลบริษัท/เลขภาษีในฟอร์ม ให้แอดมินออกใน PEAK
- Stripe webhook อาจโชว์ "failed" เพราะ Apps Script ตอบ 302 redirect — แต่ข้อมูลถูกมาร์คจริง (ปกติ)
