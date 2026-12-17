/*************************************************************************
 * USF (Ultimate Success Formula) — Registration backend
 * - doPost : รับฟอร์มลงทะเบียน → เขียนแถวลง Google Sheet
 *            + รับ Stripe webhook (checkout.session.completed) → มาร์ค "จ่ายแล้ว"
 * - doGet  : ?action=freecount&code=XXX  → นับโควตาโค้ดฟรี (JSONP)
 *            ?action=ping                → เช็กว่า deploy ติด
 *
 * วิธี deploy:
 *   1) เปิดชีต → Extensions → Apps Script → วางโค้ดนี้
 *   2) Deploy → New deployment → Web app
 *      - Execute as: Me
 *      - Who has access: Anyone
 *   3) ก็อป Web app URL (.../exec) ไปใส่ FORM_ENDPOINT ในหน้าขาย USF
 *   4) (ภายหลัง) เอา URL เดียวกันไปใส่ใน Stripe → Webhooks → endpoint
 *************************************************************************/

var SHEET_ID = '1nhIMA-T-dMvl6KcChA3l7ZE9CRyWi8eE62nNLY9e3xg';
var TAB      = 'Sheet1';
var TZ       = 'Asia/Bangkok';

/* GHL / Solid — ติดแท็ก usf เมื่อ "ยืนยันแล้ว" (ฟรี หรือ จ่าย Stripe สำเร็จ) → dashboard นับจากแท็กนี้
   *** ใส่ GHL_TOKEN ใน Script Properties (Project Settings → Script properties) อย่า hardcode ในโค้ด (รีโปเป็น public) ***
   ถ้ายังไม่ใส่ token → ระบบข้ามการติดแท็ก (ไม่ error) ยังเขียนลงชีตปกติ */
var GHL_LOCATION_ID = '1kjoVEGRirKCa6mGsKU0';   // location ของ Chana (override ได้ที่ Script Properties ชื่อเดียวกัน)
var GHL_TAG         = 'usf';

/* โค้ดฟรี + โควตา (null = ไม่จำกัด) — ให้ตรงกับหน้าขาย */
var FREE_CODES  = { 'CHANA': null, 'FAI': null };
/* โค้ดลดราคา (ไว้ validate ฝั่ง server เผื่ออยาก) */
var PROMO_CODES = { 'CHANA50%':1, 'FAI50%':1, 'GAM50%':1, 'PINK50%':1, 'MEETC':1, 'GIFT':1 };

/* คอลัมน์ (1-based) — ให้ตรงกับหัวตารางแถว 1 */
var COL = {
  time:1, name:2, nick:3, email:4, tel:5, line:6, company:7, position:8, problem:9,
  code:10, price:11, invoice:12, taxName:13, taxId:14, taxAddr:15, taxBranch:16,
  payBy:17, payStatus:18, ref:19, pdpa:20, copyright:21, media:22, paidAt:23, paidAmt:24
};
var NCOLS = 24;

function ss_()  { return SpreadsheetApp.openById(SHEET_ID); }
function sh_()  { return ss_().getSheetByName(TAB); }
function now_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss'); }

/* ---------- GET : freecount / ping ---------- */
function doGet(e) {
  var p = (e && e.parameter) ? e.parameter : {};
  if (p.action === 'ping') return _json({ ok: true, ts: now_() }, p.callback);

  if (p.action === 'freecount' && p.code) {
    var code  = String(p.code).trim().toUpperCase();
    var quota = (code in FREE_CODES) ? FREE_CODES[code] : undefined;
    if (quota === undefined) return _json({ ok:true, isFree:false, code:code }, p.callback);
    var used      = countFreeUses_(code);
    var remaining = (quota === null) ? null : Math.max(0, quota - used);
    return _json({ ok:true, isFree:true, code:code, quota:quota, used:used,
                   remaining:remaining, soldOut:(quota !== null && used >= quota) }, p.callback);
  }
  return _json({ ok:false, error:'unknown action' }, p.callback);
}

/* ---------- POST : register หรือ Stripe webhook ---------- */
function doPost(e) {
  try {
    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '';
    // Stripe webhook มาเป็น JSON ที่มี "type" + "data"
    if (raw && raw.charAt(0) === '{') {
      var ev = null; try { ev = JSON.parse(raw); } catch (x) {}
      if (ev && ev.type && ev.data) return handleStripe_(ev);
    }
    return handleRegister_((e && e.parameter) ? e.parameter : {});
  } catch (err) {
    return _json({ ok:false, error:String(err) });
  }
}

/* ---------- บันทึกการลงทะเบียน ---------- */
function handleRegister_(p) {
  var lock = LockService.getScriptLock();
  try { lock.waitLock(8000); } catch (x) {}
  try {
    var sh   = sh_();
    var code = String(p.code || '').trim().toUpperCase();
    var isFree = (code in FREE_CODES);

    // กันโควตาโค้ดฟรีเกิน (ถ้ากำหนดไว้)
    if (isFree && FREE_CODES[code] !== null) {
      if (countFreeUses_(code) >= FREE_CODES[code]) {
        return _json({ ok:false, error:'FREE_SOLD_OUT', code:code });
      }
    }

    var payBy  = isFree ? 'ฟรี' : 'Stripe';
    var status = isFree ? 'ฟรี (ยืนยันแล้ว)' : 'รอชำระ';
    var row = new Array(NCOLS).fill('');
    row[COL.time-1]      = now_();
    row[COL.name-1]      = p.name || '';
    row[COL.nick-1]      = p.nickname || '';
    row[COL.email-1]     = p.email || '';
    row[COL.tel-1]       = p.tel || '';
    row[COL.line-1]      = p.line || '';
    row[COL.company-1]   = p.company || '';
    row[COL.position-1]  = p.position || '';
    row[COL.problem-1]   = p.problem || '';
    row[COL.code-1]      = code;
    row[COL.price-1]     = p.price || '';
    row[COL.invoice-1]   = (p.invoice === 'yes' || p.invoice === '1' || p.invoice === 'true') ? 'ใช่' : '';
    row[COL.taxName-1]   = p.taxName || '';
    row[COL.taxId-1]     = p.taxId || '';
    row[COL.taxAddr-1]   = p.taxAddr || '';
    row[COL.taxBranch-1] = p.taxBranch || '';
    row[COL.payBy-1]     = payBy;
    row[COL.payStatus-1] = status;
    row[COL.ref-1]       = p.ref || '';
    row[COL.pdpa-1]      = yn_(p.pdpa);
    row[COL.copyright-1] = yn_(p.copyright);
    row[COL.media-1]     = yn_(p.media);
    sh.appendRow(row);
    var r = sh.getLastRow();
    // บังคับเบอร์โทร + เลขผู้เสียภาษี เป็น "ข้อความ" กันเลข 0 หน้าหาย / กันเลขยาวกลายเป็น 1.05E+12
    if (p.tel)   sh.getRange(r, COL.tel).setNumberFormat('@').setValue(String(p.tel));
    if (p.taxId) sh.getRange(r, COL.taxId).setNumberFormat('@').setValue(String(p.taxId));

    if (isFree) ghlTagUsf_(p.name, p.email, p.tel);   // ฟรี = ยืนยันแล้ว → ติดแท็ก usf ทันที (จ่ายเงิน → ติดตอน Stripe webhook)
    return _json({ ok:true, free:isFree, rowNo:r });
  } finally {
    try { lock.releaseLock(); } catch (x) {}
  }
}

/* ---------- Stripe webhook → มาร์ค "จ่ายแล้ว" โดยจับคู่ด้วย client_reference_id ---------- */
function handleStripe_(ev) {
  if (ev.type !== 'checkout.session.completed' && ev.type !== 'checkout.session.async_payment_succeeded') {
    return _json({ ok:true, ignored:ev.type });
  }
  var s = ev.data.object || {};
  var ref    = s.client_reference_id || '';
  var amount = (s.amount_total != null) ? (s.amount_total / 100) : '';
  var email  = (s.customer_details && s.customer_details.email) || s.customer_email || '';
  if (!ref) return _json({ ok:true, note:'no client_reference_id' });

  var sh = sh_(), data = sh.getDataRange().getValues();
  for (var i = data.length - 1; i >= 1; i--) {        // ไล่จากล่างขึ้นบน หาแถวล่าสุดที่ ref ตรง
    if (String(data[i][COL.ref-1]) === String(ref)) {
      var r = i + 1;
      sh.getRange(r, COL.payStatus).setValue('จ่ายแล้ว');
      sh.getRange(r, COL.paidAt).setValue(now_());
      sh.getRange(r, COL.paidAmt).setValue(amount);
      if (email && !data[i][COL.email-1]) sh.getRange(r, COL.email).setValue(email);
      ghlTagUsf_(data[i][COL.name-1], data[i][COL.email-1] || email, data[i][COL.tel-1]);  // จ่ายสำเร็จ → ติดแท็ก usf
      return _json({ ok:true, matchedRow:r, ref:ref, amount:amount });
    }
  }
  return _json({ ok:true, note:'ref not found', ref:ref });
}

/* ---------- helpers ---------- */
function countFreeUses_(code) {
  var data = sh_().getDataRange().getValues(), n = 0;
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][COL.code-1]).trim().toUpperCase() === code &&
        String(data[i][COL.payBy-1]).indexOf('ฟรี') !== -1) n++;
  }
  return n;
}
function yn_(v){ return (v === 'yes' || v === '1' || v === 'true' || v === 'on' || v === 'ใช่') ? 'ยินยอม' : ''; }

/* ---------- GHL : upsert contact + ติดแท็ก usf ----------
   dedup ด้วย email/phone (GHL upsert รวมให้เอง) · ข้ามเงียบๆ ถ้ายังไม่มี GHL_TOKEN */
function ghlTagUsf_(name, email, tel) {
  var props = PropertiesService.getScriptProperties();
  var token = props.getProperty('GHL_TOKEN');
  if (!token) return;                 // ยังไม่ตั้ง token → ข้าม (ไม่ error)
  if (!email && !tel) return;         // ไม่มี key ให้ dedup → ข้าม
  var loc   = props.getProperty('GHL_LOCATION_ID') || GHL_LOCATION_ID;
  var parts = String(name || '').trim().split(/\s+/);
  var body  = { locationId: loc, tags: [GHL_TAG], source: 'USF Seminar' };
  if (parts[0]) { body.firstName = parts.shift(); body.lastName = parts.join(' '); }
  if (email) body.email = String(email).trim();
  if (tel)   body.phone = String(tel).trim();
  try {
    UrlFetchApp.fetch('https://services.leadconnectorhq.com/contacts/upsert', {
      method: 'post', contentType: 'application/json',
      headers: { Authorization: 'Bearer ' + token, 'Version': '2021-07-28' },
      payload: JSON.stringify(body), muteHttpExceptions: true
    });
  } catch (e) { /* ไม่ให้ GHL ล่มกระทบการเขียนชีต */ }
}

/* รันเองใน editor เพื่อเทสว่า token/location ถูก (ดู Execution log) */
function testGhlTag() {
  ghlTagUsf_('USF Test', 'usf-ghl-test@example.com', '0800000000');
  Logger.log('ส่ง upsert แล้ว — เช็กใน GHL ว่ามี contact tag usf (ลบ test ออกได้)');
}

function _json(obj, callback) {
  var txt = JSON.stringify(obj);
  if (callback) return ContentService.createTextOutput(callback + '(' + txt + ')')
                        .setMimeType(ContentService.MimeType.JAVASCRIPT);   // JSONP สำหรับ freecount
  return ContentService.createTextOutput(txt).setMimeType(ContentService.MimeType.JSON);
}
