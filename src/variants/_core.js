/* ===== shared behaviour: lists, countdown, registration → Sheet → Stripe/LINE, motion ===== */
const pe=_P('usf-pains'),tally=_P('usf-tally');
if(pe){
 pe.innerHTML=D.pains.map((p,i)=>`<label class="pain" data-p="${p[1]}"><input type="checkbox" id="usf-p${i}"><span class="box"><svg viewBox="0 0 24 24"><path pathLength="1" d="M20 6 9 17l-5-5"/></svg></span><span><b>${esc(p[0])}</b><small>คลาสนี้แก้ด้วย ${esc(painFix(p[1]))}</small></span></label>`).join('');
 pe.addEventListener('change',()=>{const n=pe.querySelectorAll('input:checked').length;
  tally.className='tally'+(n?' on':'');
  tally.innerHTML=n?`คุณติ๊กไป ${n} ข้อ ทุกข้อมีคำตอบอยู่ในสมการความสำเร็จ 4 ตัว <a href="#register">จองที่นั่งเลย</a>`:''});
}
if(_P('usf-who'))_P('usf-who').innerHTML=D.who.map(w=>`<li><span class="icbox">${ic(w[0])}</span><span><b>${esc(w[1])}</b><span>${esc(w[2])}</span></span></li>`).join('');
if(_P('usf-faq'))_P('usf-faq').innerHTML=D.faq.map(f=>`<details><summary>${esc(f[0])}${ic('plus')}</summary><p>${esc(f[1])}</p></details>`).join('');

/* countdown to the event, in every [data-usf-count] box */
const cboxes=[...R.querySelectorAll('[data-usf-count]')];
cboxes.forEach(b=>b.innerHTML=[['d','วัน'],['h','ชั่วโมง'],['m','นาที'],['s','วินาที']].map(u=>`<div><b data-u="${u[0]}">--</b><span>${u[1]}</span></div>`).join(''));
const target=new Date('2027-01-24T13:00:00+07:00').getTime();
const tick=()=>{const s=Math.max(0,Math.floor((target-Date.now())/1000));const v={d:Math.floor(s/86400),h:Math.floor(s%86400/3600),m:Math.floor(s%3600/60),s:s%60};
 cboxes.forEach(box=>box.querySelectorAll('b').forEach(b=>{const t=String(v[b.dataset.u]).padStart(2,'0');if(b.textContent===t)return;const first=b.textContent==='--';b.textContent=t;
  if(!RM&&!first&&b.animate)b.animate([{transform:'translateY(45%)',opacity:0},{transform:'none',opacity:1}],{duration:500,easing:'cubic-bezier(.16,1,.3,1)'})}));
 if(s<=0)cboxes.forEach(b=>b.hidden=true)};
if(cboxes.length){tick();setInterval(tick,1000)}

/* ===== USF registration → Google Sheet (Apps Script) → Stripe / LINE ===== */
const USF_ENDPOINT="https://script.google.com/macros/s/AKfycbyWmD872kzMfnkxRUY3xRnJ_nZPCk2P3I8dXjlpWiufrw3AKSkWRnEhHUNw0_iLSPrI/exec";
const USF_LINE="https://line.me/ti/g2/8q_Kmyt74PMFkw07B0m88GwXRLjN9dTz_iNm7Q?utm_source=invitation&utm_medium=link_copy&utm_campaign=default";
/* [ราคา, ลิงก์ Stripe] — novat = ราคาปกติ, vat = ขอใบกำกับ (รวมภาษี ×1.04) */
const USF_PRICE={
 full:{ novat:["9,950","https://buy.stripe.com/6oU5kCcCv5NJ2cE6f0g360D"], vat:["10,348","https://buy.stripe.com/eVq5kCeKDcc718A8n8g360B"]},
 promo:{novat:["4,950","https://buy.stripe.com/9B6aEW6e70tp7wY6f0g360C"], vat:["5,148","https://buy.stripe.com/28E4gycCv2Bx9F6eLwg360E"]}};
const USF_CODES={"CHANA":"free","FAI":"free","CHANA50%":"promo","FAI50%":"promo","GAM50%":"promo","PINK50%":"promo"};
const usfNorm=s=>(s||"").replace(/[\s​‌‍﻿]/g,"").toUpperCase();
let USF_TIER="full";
const _V=n=>_P('usfForm').elements[n].value.trim();
const _go=id=>_P(id).scrollIntoView({block:'center',behavior:RM?'auto':'smooth'});

function usfShow(w){ _P('usfForm').hidden=w!=='form'; _P('usf-pay-panel').hidden=w!=='pay'; _P('usf-done').hidden=w!=='done'; }
function usfErr(id,m){ var e=_P(id); e.textContent=m; e.className='uf-err'; void e.offsetWidth; e.className='uf-err on'; }
function usfClr(id){ _P(id).className='uf-err'; }
function usfPrice(){
 if(USF_TIER==='free'){ _P('usf-price').textContent='0'; _P('usf-inv-row').style.display='none'; _P('usf-tax').hidden=true;
  _P('usf-msg').style.color='#176826'; _P('usf-msg').innerHTML='โค้ดนี้เข้าร่วม <b>ฟรี</b> — กดยืนยันลงทะเบียนได้เลย';
  _P('usf-paybtn').textContent='ยืนยันลงทะเบียน (ฟรี)'; return; }
 _P('usf-inv-row').style.display='flex';
 const vat=_P('usf-invoice').checked?'vat':'novat', row=USF_PRICE[USF_TIER][vat];
 _P('usf-price').textContent=row[0];
 _P('usf-paybtn').textContent='ยืนยันและชำระเงิน '+row[0]+' บาท';
 _P('usf-msg').style.color='#4D6883';
 _P('usf-msg').textContent=(USF_TIER==='promo'?'ราคาพิเศษจากโค้ด':'ราคาปกติ')+(_P('usf-invoice').checked?' (รวมภาษี)':'');
}

/* ขั้น 1 : ตรวจข้อมูล + โค้ด → เปิด pay panel */
_P('usf-check').addEventListener('click',function(){
 usfClr('usf-err');
 if(!_V('name')||!_V('email')||!_V('tel')) return usfErr('usf-err','กรุณากรอก ชื่อ-นามสกุล, Email และ เบอร์โทร ให้ครบ');
 if(!/^\S+@\S+\.\S+$/.test(_V('email'))) return usfErr('usf-err','รูปแบบ Email ไม่ถูกต้อง');
 if(!_P('c-pdpa').checked||!_P('c-copy').checked) return usfErr('usf-err','กรุณายอมรับเงื่อนไข PDPA และลิขสิทธิ์ก่อนดำเนินการต่อ');
 const key=usfNorm(_V('code')), mapped=key?USF_CODES[key]:null;
 if(key&&!mapped) return usfErr('usf-err','ไม่พบโค้ด "'+key+'" — ตรวจสอบอีกครั้ง หรือเว้นว่างไว้');
 USF_TIER = mapped==='free'?'free':(mapped==='promo'?'promo':'full');
 const btn=this;
 if(USF_TIER==='free'){
  btn.disabled=true; btn.textContent='กำลังตรวจสอบสิทธิ์...';
  usfJsonp(USF_ENDPOINT+'?action=freecount&code='+encodeURIComponent(key),function(r){
   btn.disabled=false; btn.textContent='ยืนยัน & ดำเนินการต่อ';
   if(r&&r.soldOut) return usfErr('usf-err','โค้ดฟรีนี้เต็มแล้ว — กรุณาลงทะเบียนราคาปกติ');
   usfPrice(); usfShow('pay'); _go('usf-pay-panel');
  });
  return;
 }
 usfPrice(); usfShow('pay'); _go('usf-pay-panel');
});
_P('usf-invoice').addEventListener('change',function(){ _P('usf-tax').hidden=!this.checked; usfPrice(); });
_P('usf-back').addEventListener('click',function(){ usfShow('form'); _go('usfForm'); });

/* ขั้น 2 : บันทึกลงชีต → ไป Stripe (จ่าย) หรือ แสดง LINE (ฟรี) */
_P('usf-paybtn').addEventListener('click',function(){
 usfClr('usf-pay-err');
 const inv=(USF_TIER!=='free'&&_P('usf-invoice').checked);
 var taxName='',taxId='',taxAddr='',taxBranch='';
 if(inv){
  taxName=_P('tax-name').value.trim(); taxId=_P('tax-id').value.trim();
  taxAddr=_P('tax-addr').value.trim(); taxBranch=_P('tax-branch').value.trim();
  if(!taxName||!taxId||!taxAddr||!taxBranch) return usfErr('usf-pay-err','กรุณากรอกข้อมูลใบกำกับภาษีให้ครบ');
  if(!/^\d{13}$/.test(taxId)) return usfErr('usf-pay-err','เลขผู้เสียภาษีต้องเป็นตัวเลข 13 หลัก');
 }
 const key=usfNorm(_V('code'));
 const row = USF_TIER==='free'?["0",""]:USF_PRICE[USF_TIER][inv?'vat':'novat'];
 const ref='SP_'+(key||'FULL')+'__USF__'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
 const data={ name:_V('name'),nickname:_V('nickname'),email:_V('email'),tel:_V('tel'),line:_V('line'),
  company:_V('company'),position:_V('position'),problem:_V('problem'),code:key,price:row[0],
  invoice:inv?'yes':'',taxName:taxName,taxId:taxId,taxAddr:taxAddr,taxBranch:taxBranch,ref:ref,
  pdpa:'yes',copyright:'yes',media:_P('c-media').checked?'yes':'' };
 const btn=this; btn.disabled=true; btn.textContent='กำลังบันทึก...';
 fetch(USF_ENDPOINT,{method:'POST',mode:'no-cors',body:new URLSearchParams(data)}).catch(function(){}).finally(function(){
  if(USF_TIER==='free'){
   _P('usf-done-msg').innerHTML='ขอบคุณที่ลงทะเบียน <b>Ultimate Success Formula</b><br>กดปุ่มด้านล่างเข้ากลุ่ม LINE OpenChat เพื่อรับรายละเอียดงาน';
   _P('usf-done-line').href=USF_LINE; usfShow('done'); _go('usf-done');
  }else{
   var link=row[1]; link+=(link.indexOf('?')===-1?'?':'&')+'client_reference_id='+encodeURIComponent(ref);
   window.location.href=link;
  }
 });
});

function usfJsonp(url,cb){
 const cbn='usfcb_'+Date.now()+Math.floor(Math.random()*1e4);
 const s=document.createElement('script');
 window[cbn]=function(r){ cb(r); try{delete window[cbn];}catch(e){} s.remove(); };
 s.onerror=function(){ cb(null); s.remove(); };
 s.src=url+'&callback='+cbn; document.body.appendChild(s);
}

/* ===== motion ===== */
/* icons: swap each <use> for the real paths so every stroke can draw and every part can move */
R.querySelectorAll('svg.ic').forEach(s=>{const u=s.querySelector('use');if(!u)return;const id=(u.getAttribute('href')||'').slice(1),sym=document.getElementById(id);if(!sym)return;
 s.setAttribute('viewBox',sym.getAttribute('viewBox'));s.setAttribute('aria-hidden','true');s.dataset.i=id.slice(2);s.innerHTML=sym.innerHTML;
 s.querySelectorAll('path,circle,rect').forEach((p,i)=>{p.setAttribute('pathLength','1');p.style.setProperty('--k',i)})});
R.querySelectorAll('[data-r=stagger]').forEach(g=>[...g.children].forEach((c,i)=>c.style.setProperty('--i',i)));
/* rect check, not IntersectionObserver: a clip-path hidden element has no visible area, so an observer would never fire for it */
const pend=[];let sch=0;
const check=()=>{sch=0;const vh=innerHeight,vw=innerWidth;for(let i=pend.length-1;i>=0;i--){const [el,fn,f]=pend[i],r=el.getBoundingClientRect();
 if((r.width||r.height)&&r.bottom>0&&r.top<vh*(1-f)&&r.right>0&&r.left<vw){pend.splice(i,1);fn(el)}}};
const schedule=()=>{if(!sch)sch=requestAnimationFrame(check)};
const seen=(els,fn,f)=>{[...els].forEach(el=>pend.push([el,fn,f||.06]));schedule()};
addEventListener('scroll',schedule,{capture:true,passive:true});addEventListener('resize',schedule);
seen(R.querySelectorAll('[data-r]'),el=>el.classList.add('in'));
seen(R.querySelectorAll('svg.ic'),el=>el.classList.add('on'),.001);
/* clips play only while on screen; reduced motion gets controls instead of autoplay */
const vids=R.querySelectorAll('video[data-usf-video]');
const vio='IntersectionObserver' in window?new IntersectionObserver(es=>es.forEach(e=>{const v=e.target;if(e.isIntersecting){if(!RM)v.play().catch(()=>{})}else v.pause()}),{threshold:.3}):null;
vids.forEach(v=>{v.muted=true;if(RM)v.controls=true;if(vio)vio.observe(v)});
R.querySelectorAll('[data-cues-for]').forEach(box=>{const k=box.dataset.cuesFor,v=R.querySelector(`video[data-usf-video="${k}"]`),cues=D.cues[k];if(!v||!cues)return;
 const th=box.querySelector('.th'),en=box.querySelector('.en');let cur=-1;
 const upd=()=>{let i=0;cues.forEach((c,j)=>{if(v.currentTime>=c[0])i=j});
  if(i!==cur){cur=i;th.textContent=cues[i][1];en.textContent=cues[i][2];
   if(!RM&&box.animate)box.animate([{opacity:0,transform:'translateY(10px)'},{opacity:1,transform:'none'}],{duration:550,easing:'cubic-bezier(.16,1,.3,1)'})}
  if(!v.paused)requestAnimationFrame(upd)};
 v.addEventListener('play',()=>requestAnimationFrame(upd));v.addEventListener('seeked',upd);upd()});
R.querySelectorAll('[data-sound-for]').forEach(b=>{const v=R.querySelector(`video[data-usf-video="${b.dataset.soundFor}"]`);if(!v)return;
 b.addEventListener('click',()=>{const on=v.muted;v.muted=!on;b.setAttribute('aria-pressed',String(on));b.querySelector('span').textContent=on?'ปิดเสียง':'ฟังเสียงอาจารย์';
  if(on){v.currentTime=0;v.play().catch(()=>{})}})});

/* sticky bar: shows after the hero, hides at the form */
const sb=R.querySelector('.sticky'),hero=R.querySelector('[data-hero]');
if(sb&&hero&&'IntersectionObserver' in window){let a=true,b=false;const set=()=>sb.classList.toggle('show',!a&&!b);
 new IntersectionObserver(e=>{a=e[0].isIntersecting;set()}).observe(hero);
 new IntersectionObserver(e=>{b=e[0].isIntersecting;set()}).observe(_P('register'))}

/* in-page links glide instead of jump */
R.addEventListener('click',e=>{const a=e.target.closest('a[href^="#"]');if(!a)return;const t=document.getElementById(a.getAttribute('href').slice(1));if(!t)return;
 e.preventDefault();t.scrollIntoView({behavior:RM?'auto':'smooth',block:'start'})});
