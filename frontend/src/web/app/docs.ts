/* ---------- เอกสาร (ใบรายงาน / รายงานสรุป) — พิมพ์หรือบันทึกเป็น PDF ได้ ---------- */
function openDoc(title, html, extra = '') {
  $('doc').innerHTML = `<div class="doc-bar"><button class="ibtn" onclick="closeDoc()" aria-label="กลับ">${ic('back', 22, 2)}</button><b>${esc(title)}</b><span class="sp"></span>${extra}
    <button class="btn primary sm" onclick="window.print()">${ic('print', 16, 2)}บันทึกเป็น PDF</button></div>
    <div class="doc-scroll" tabindex="0" aria-label="เนื้อหาเอกสาร"><article class="paper">${html}</article></div>`;
  $('doc').classList.add('open'); $('doc').setAttribute('aria-hidden', 'false'); $('doc').querySelector('.doc-scroll').scrollTop = 0;
  document.title = title; syncHistory();
}
function closeDoc() { $('doc').classList.remove('open', 'bigcal'); $('doc').setAttribute('aria-hidden', 'true'); document.title = 'Guru IT Service Desk'; syncHistory(); }
const paperHead = (title, en, right) => `<header class="p-head"><img src="img/logo-old.png" class="p-logo" alt="Guru IT Solution Co., Ltd." width="150" height="44">
  <div class="p-title"><h1>${title}</h1><small>${en}</small>${right || ''}</div></header>`;

/* หัวหน้าทีม/ผู้ดูแล: ส่งใบรายงาน (รวมเช็กลิสต์) ถึงหัวหน้าพนักงานของบริษัททางอีเมล */
/* ส่งจากอีเมลของตัวเอง: เปิดโปรแกรมอีเมลของช่าง (Outlook ฯลฯ) พร้อมผู้รับ หัวข้อ และเนื้อหา — ลายเซ็นและกล่องจดหมายเป็นของช่างเอง
   ผู้รับกติกาเดียวกับเซิร์ฟเวอร์: งานแจ้งเหตุ → ผู้แจ้ง · งาน MA → หัวหน้าพนักงาน (ไม่มี → อีเมลบริษัท)
   shortcut: mailto แนบไฟล์ไม่ได้ — กด "บันทึกเป็น PDF" แล้วแนบเองก่อนส่ง */
/* PDF + ร่างอีเมลแนบไฟล์: วาดใบรายงานเป็นภาพ A4 (html2canvas) → PDF (jsPDF) → ห่อเป็น .eml ที่มีหัว X-Unsent: 1
   ดับเบิลคลิกไฟล์ .eml แล้ว Outlook บนเครื่องเปิดเป็นร่างพร้อมผู้รับ หัวข้อ เนื้อหา และ PDF — ช่างกดส่งเอง
   shortcut: PDF เป็นภาพ (เลือกคัดลอกข้อความไม่ได้) และโหลดไลบรารีจาก cdnjs ตอนกดครั้งแรก (ต้องมีอินเทอร์เน็ต) — ย้ายไปสร้างฝั่งเซิร์ฟเวอร์เมื่อต้องการข้อความในไฟล์ */
const loadScript = src => new Promise((ok, no) => { const e = document.createElement('script'); e.src = src; e.onload = ok; e.onerror = () => no(new Error('โหลดตัวสร้าง PDF ไม่ได้ (ต้องต่ออินเทอร์เน็ต)')); document.head.appendChild(e); });
/* ถ้อยคำอังกฤษทางการสำหรับ PDF (พจนานุกรมหน้าจอใช้คำสั้นสำหรับ UI) — แทนที่เฉพาะข้อความทั้งก้อนที่ตรงกัน */
const FORMAL_EN = [[/^What was done$/, 'Details of Work Performed'], [/^Start work$/, 'Work Commenced'], [/^Photos$/, 'Photographic Documentation'], [/^Technician · /, 'Service Engineer · '], [/^Reported issue$/, 'Reported Issue']];
function formalEN(root) {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), nodes = [];
  for (let n = w.nextNode(); n; n = w.nextNode()) nodes.push(n);
  for (const n of nodes) { const v = n.nodeValue.trim(); for (const [re, to] of FORMAL_EN as [RegExp, string][]) if (re.test(v)) { n.nodeValue = n.nodeValue.replace(v, v.replace(re, to)); break; } }
}
/* ฟอนต์ Prompt โหลดแบบ lazy: fonts.ready ไม่รอฟอนต์ที่ยังไม่เคยถูกเรียก → ต้องสั่งโหลดทุกน้ำหนักก่อนวาด ไม่งั้นวัดความกว้างด้วยฟอนต์สำรองแล้วตัวอักษรเบียดกัน */
/* html2canvas จัดวางตัวอักษรในสำเนาเอกสาร (iframe) ที่ฟอนต์ยังไม่โหลด → ใช้ฟอนต์สำรองที่แคบกว่าวัดตำแหน่ง แต่วาดด้วย Prompt ที่กว้างกว่า = ไทย/อังกฤษเบียดทับกัน → ต้องรอให้สำเนาโหลดฟอนต์ครบก่อนจัดวาง */
let pdfFontCss: Promise<string> | null = null;
const getPdfFontCss = () => pdfFontCss ||= (async () => {
  const css = await (await fetch('css/prompt.css')).text(), urls = [...new Set([...css.matchAll(/url\(([^)]+)\)/g)].map(m => m[1]))];
  let out = css;
  for (const u of urls) {
    const buf = new Uint8Array(await (await fetch('css/' + u)).arrayBuffer()); let bin = ''; for (let i = 0; i < buf.length; i += 8192) bin += String.fromCharCode(...buf.subarray(i, i + 8192));
    out = out.split(`url(${u})`).join(`url(data:font/woff2;base64,${btoa(bin)})`);
  }
  return out;
})().catch(e => { pdfFontCss = null; throw e; });
const cloneFonts = async (doc: Document) => { try { const st = doc.createElement('style'); st.textContent = await getPdfFontCss(); doc.head.appendChild(st);
  await Promise.all([400, 500, 600, 700].flatMap(w => ['Thai ก', 'Latin Aa'].map(t => doc.fonts.load(`${w} 16px Prompt`, t)))); await doc.fonts.ready; await new Promise(r => setTimeout(r, 100)); } catch {} };
const loadFonts = async () => { try { await Promise.all([400, 500, 600, 700].flatMap(w => ['Thai ก', 'Latin Aa'].map(t => document.fonts.load(`${w} 16px Prompt`, t)))); await document.fonts.ready; } catch {} };
async function htmlToPdf(html: string): Promise<ArrayBuffer> {
  if (!window.html2canvas) await loadScript('https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js');
  if (!window.jspdf) await loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
  const stage = document.createElement('div');
  stage.style.cssText = 'position:fixed;left:-10000px;top:0;width:794px;background:#fff;text-rendering:geometricPrecision;-webkit-font-smoothing:antialiased;font-kerning:normal;letter-spacing:.01px';   // letter-spacing≠0 → html2canvas วาดทีละตัวด้วยความกว้างจริงของฟอนต์ ไม่ยึดตำแหน่งคำจากการจัดวางของเบราว์เซอร์ (ที่ปัดเศษแล้วเบียด) — ทดสอบจำลองจอซูม 150% แล้วช่องไฟถูกต้อง
  //    // Windows/จอซูม 125–150%: เปิดตำแหน่งตัวอักษรแบบเศษพิกเซล ไม่งั้น html2canvas วัดช่องไฟแคบกว่าที่วาด = ตัวเบียดทับ
  stage.innerHTML = `<article class="paper" style="box-shadow:none;margin:0;max-width:none;padding:28px 32px">${html}</article>`;
  document.body.appendChild(stage);
  try {
    await loadFonts();
    // รูป (เช่น ลายเซ็นที่โหลดจาก /api) ต้องโหลดเสร็จก่อนวาดลง PDF
    await Promise.all([...stage.querySelectorAll('img')].map(i => i.complete ? null : new Promise(r => { i.onload = i.onerror = r; })));
    // ไม่ให้การ์ด/หัวข้อ (.keep) คร่อมรอยตัดหน้า: ถ้าจะคร่อมให้ดันลงหน้าถัดไป
    const pageCss = 277 * 794 / 190;
    stage.querySelectorAll<HTMLElement>('.keep').forEach(el => {
      const top = el.offsetTop, bot = top + el.offsetHeight;
      if (Math.floor(top / pageCss) !== Math.floor((bot - 1) / pageCss) && el.offsetHeight < pageCss) el.style.marginTop = `${pageCss - (top % pageCss)}px`;
    });
    const cv = await html2canvas(stage, { scale: 2, backgroundColor: '#fff', useCORS: true, onclone: cloneFonts });
    const pdf = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' }), W = 190, H = 277, pxMm = cv.width / W, slice = Math.floor(H * pxMm);
    for (let y = 0, p = 0; y < cv.height; y += slice, p++) {
      const part = document.createElement('canvas'); part.width = cv.width; part.height = Math.min(slice, cv.height - y);
      part.getContext('2d').drawImage(cv, 0, y, cv.width, part.height, 0, 0, cv.width, part.height);
      if (p) pdf.addPage();
      pdf.addImage(part.toDataURL('image/jpeg', 0.92), 'JPEG', 10, 10, W, part.height / pxMm);
    }
    return pdf.output('arraybuffer');
  } finally { stage.remove(); }
}
/* ตัดหน้า PDF ระหว่างแถว ไม่ผ่ากลางแถวตาราง/หัวข้อ/ช่องเซ็น: ดันสิ่งที่คร่อมเส้นหน้าไปขึ้นหน้าใหม่ (แถวตารางแทรกแถวเว้นว่าง) · หัวข้อติดไปกับเนื้อหาถัดไป */
function keepRows(stage: HTMLElement, pageCss: number) {
  const w = stage.getBoundingClientRect().width; if (w > 100) pageCss = 277 * w / 190;   // PDF ยืดความกว้างจริงของภาพเต็ม 190 มม. → ความสูงหน้าคิดจากความกว้างจริงในสำเนา
  const els = [...stage.querySelectorAll<HTMLElement>('tr, h2, .p-text, .p-signs, .p-note, .p-foot, .csr-note, .csr-sign, .csr-foot, .csr-h')];
  for (const el of els) {
    const st = stage.getBoundingClientRect().top, r = el.getBoundingClientRect(), top = r.top - st;
    const tail = el.tagName === 'H2' ? 90 : 0, bottom = r.bottom - st + tail, end = (Math.floor(top / pageCss) + 1) * pageCss;
    if (bottom <= end - 4 || r.height + tail > pageCss * 0.6 || top % pageCss < 8) continue;
    const push = end - top + 12;
    if (el.tagName === 'TR') { const sp = document.createElement('tr'); sp.innerHTML = `<td colspan="20" style="height:${push}px;padding:0;border:0;background:#fff"></td>`; el.before(sp); }
    else el.style.marginTop = `${(parseFloat(getComputedStyle(el).marginTop) || 0) + push}px`;
  }
}
function blankCanvas(c: HTMLCanvasElement) {
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  for (let i = 0; i < d.length; i += 4 * 7) if (d[i] < 245 || d[i + 1] < 245 || d[i + 2] < 245) return false;
  return true;
}
async function reportPdf(tk, l = 'th') {
  if (!window.html2canvas) await loadScript('https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js');
  if (!window.jspdf) await loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
  // สร้างเนื้อหาเป็นภาษา l แบบซิงโครนัส (ไม่แตะภาษาของหน้าจอ): ตัวเลข/วันที่ใช้โลแคล l · ใบรายงานทั่วไปแปลด้วยพจนานุกรม · ข้อความที่ช่างพิมพ์เองคงเดิม
  locOverride = l === 'en' ? 'en-GB' : 'th-TH';
  let html; try { html = reportHtml(tk, l); } finally { locOverride = null; }
  const stage = document.createElement('div');
  stage.style.cssText = 'position:fixed;left:-10000px;top:0;width:794px;background:#fff;text-rendering:geometricPrecision;-webkit-font-smoothing:antialiased;font-kerning:normal;letter-spacing:.01px';   // letter-spacing≠0 → html2canvas วาดทีละตัวด้วยความกว้างจริงของฟอนต์ ไม่ยึดตำแหน่งคำจากการจัดวางของเบราว์เซอร์ (ที่ปัดเศษแล้วเบียด) — ทดสอบจำลองจอซูม 150% แล้วช่องไฟถูกต้อง
  //    // Windows/จอซูม 125–150%: เปิดตำแหน่งตัวอักษรแบบเศษพิกเซล ไม่งั้น html2canvas วัดช่องไฟแคบกว่าที่วาด = ตัวเบียดทับ
  stage.innerHTML = `<article class="paper" style="box-shadow:none;margin:0;max-width:none;padding:28px 32px">${html}</article>`;
  document.body.appendChild(stage);
  try {
    if (l === 'en') { translateTree(stage, true); formalEN(stage); }
    await loadFonts();
    // รูปประกอบ (หน้าถัดไปในใบรายงาน MA) ต้องขึ้นต้นที่หน้าใหม่ ไม่ใช่ต่อท้ายหน้าแรกแล้วถูกตัดกลางรูป
    const pageCss = 277 * 794 / 190, nb = stage.querySelector<HTMLElement>('.p-newpage');
    if (nb) nb.style.marginTop = `${(pageCss - (nb.offsetTop % pageCss)) % pageCss}px`;
    // ตัดหน้าระหว่างแถว: วัดในสำเนาที่ html2canvas วาดจริง (ใช้ฟอนต์ PDF แถวสูงไม่เท่าหน้าจอ)
    const cv = await html2canvas(stage, { scale: 2, backgroundColor: '#fff', useCORS: true, onclone: async (doc: Document, el: HTMLElement) => { await cloneFonts(doc); keepRows(el, pageCss); } });
    const pdf = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' }), W = 190, H = 277, pxMm = cv.width / W, slice = Math.floor(H * pxMm);
    for (let y = 0, p = 0; y < cv.height; y += slice, p++) {
      const part = document.createElement('canvas'); part.width = cv.width; part.height = Math.min(slice, cv.height - y);
      part.getContext('2d').drawImage(cv, 0, y, cv.width, part.height, 0, 0, cv.width, part.height);
      if (p && blankCanvas(part)) break;   // ส่วนท้ายที่เหลือเป็นแค่ขอบขาว: ไม่ต้องขึ้นหน้าว่าง
      if (p) pdf.addPage();
      pdf.addImage(part.toDataURL('image/jpeg', 0.92), 'JPEG', 10, 10, W, part.height / pxMm);
    }
    return pdf.output('arraybuffer');
  } finally { stage.remove(); }
}
const b64 = u8 => { let b = ''; for (let i = 0; i < u8.length; i += 0x8000) b += String.fromCharCode(...u8.subarray(i, i + 0x8000)); return btoa(b); };
const wrap76 = t => t.replace(/.{76}/g, '$&\r\n');
/* หลังจบงาน ช่าง "ต้อง" กด "ส่งอีเมลยืนยัน" ทุกครั้ง: แนบ PDF ภาษาอังกฤษ 1 ไฟล์ — ระบบเลือกทางเอง:
   มือถือ → เมนูแชร์ของเครื่อง · คอม Windows → ตัวช่วยเปิดร่างใน Outlook คลาสสิก (ลายเซ็น + แนบไฟล์) · อื่นๆ → ไฟล์ร่าง .eml · "Outlook เว็บ" เป็นทางสำรอง
   shortcut: ระบบรู้แค่ว่ากดปุ่ม ไม่รู้ว่าช่างกดส่งจริงในแอปอีเมลหรือไม่ (ส่งจากกล่องของช่างเอง) */
const isPhone = () => /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
const saveBlob = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); };
const pdfBlob = buf => new Blob([buf], { type: 'application/pdf' });
/* ข้อความอีเมลเป็น HTML แบบทางการ (กติกาเดียวกับตัวช่วย Outlook): ย่อหน้า "หัวข้อ: ค่า" = กล่องรายละเอียด · บรรทัดสั้น ๆ ไม่มีเครื่องหมาย = หัวข้อย่อย */
/* เนื้อเมล HTML แบบตาราง (Outlook Classic ใช้เครื่องมือ Word แสดงผล: ไม่รู้จัก max-width/กล่อง div จึงใช้ตารางกว้างคงที่ 600px + ขนาดตัวอักษรเป็น pt) */
/* ภาษาไทยในเนื้อเมล: ไม่กำหนดฟอนต์ = Outlook ใช้ฟอนต์ไทยเริ่มต้นตัวใหญ่กว่าอังกฤษ → ใช้ Leelawadee UI (คู่กับ Segoe UI) ขนาด 9pt · ข้อความไทยอยู่ในเนื้อหาเท่านั้น ไม่อยู่ในแท็ก */
const thaiFont = (html: string, pt = 9) => html.replace(/[฀-๿]+(?:[ ]+[฀-๿]+)*/g, m => `<span lang="TH" style="font-family:'Leelawadee UI',Tahoma,sans-serif;font-size:${pt}pt;mso-bidi-font-family:'Leelawadee UI';mso-bidi-font-size:${pt}pt">${m}</span>`);
// ลิงก์ยาวในเมล → ข้อความสั้นกดได้ (ลิงก์ค้นหา Google Maps จากที่อยู่ภาษาไทยยาวหลายร้อยตัวอักษร)
const mailLink = (u: string) => `<a href="${u}">${/google\.[a-z.]+\/maps|maps\.app\.goo\.gl|goo\.gl\/maps/i.test(u) ? 'View location on Google Maps' : u.length > 60 ? u.slice(0, 57) + '…' : u}</a>`;
function bodyHtml(text: string, title = '', logoSrc = 'cid:guru-logo') {
  const F = "font-family:Calibri,'Segoe UI',Arial,sans-serif";
  const isKV = (l: string) => /^[A-Za-z][A-Za-z .\/]{1,28}:\s/.test(l);
  const hl = (t: string) => esc(t).replace(/https?:\/\/[^\s<]+/g, mailLink).replace(/==(.+?)==/g, '<span style="background:#FFF3A3;color:#111827;font-weight:bold;padding:1px 4px">$1</span>');   // ==ข้อความ== = ไฮไลต์ (ช่วงวันที่ · ยอดรวม)
  const kv = (ls: string[]) => `<table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;width:100%">${ls.map(l => { const i = l.indexOf(':'); return `<tr><td width="120" valign="top" style="width:120px;padding:5px 10px 5px 0;color:#6b7480;font-size:9.5pt;border-bottom:1px solid #eceff3;${F}">${esc(l.slice(0, i))}</td><td valign="top" style="padding:5px 0;color:#111827;font-size:9.5pt;font-weight:bold;border-bottom:1px solid #eceff3;${F}">${hl(l.slice(i + 1).trim())}</td></tr>`; }).join('')}</table>`;
  const head = (s: string) => `<p style="margin:14px 0 4px;font-size:8.5pt;font-weight:bold;letter-spacing:.5px;color:#0f2a5c;${F}">${esc(s.toUpperCase())}</p>`;
  const parts = text.split(/\n[ \t]*\n/).map(para => {
    const ls = para.split('\n');
    if (ls.every(isKV)) return kv(ls);
    if (ls[0].length <= 28 && !/[,.:]/.test(ls[0])) return head(ls[0]) + (ls.slice(1).length ? (ls.slice(1).every(isKV) ? kv(ls.slice(1)) : `<p style="margin:0 0 10px;font-size:10pt;${F}">${ls.slice(1).map(esc).join('<br>')}</p>`) : '');
    return `<p style="margin:0 0 10px;font-size:10pt;line-height:1.45;${F}">${ls.map((l, k) => (k === 0 && /^Dear /.test(l) ? `<b>${esc(l)}</b>` : (k === 1 && /^Best regards,$/.test(ls[0]) ? `<b>${esc(l)}</b>` : hl(l)))).join('<br>')}</p>`;
  });
  const m = /^Service Report (\S+) — ([^·]*)/.exec(title), pj = /^Project Progress Report — (.*)$/.exec(title), bannerTitle = m ? `${m[2].trim()} Report` : pj ? 'Project Progress Report' : /^Work Report — /.test(title) ? 'Work Report' : title, ref = m ? m[1] : pj ? pj[1] : '';
  const banner = bannerTitle ? `<tr><td style="padding:6px 24px 0"><table width="100%" cellpadding="0" cellspacing="0" bgcolor="#0668d3" style="width:100%;background:#0668d3"><tr><td align="center" style="padding:12px 10px 12px;${F};font-size:13pt;font-weight:bold;color:#ffffff">${esc(bannerTitle)}${ref ? `<br><table cellpadding="0" cellspacing="0" align="center" style="margin-top:6px"><tr><td bgcolor="#ffffff" style="padding:3px 14px;background:#ffffff;color:#0668d3;font-size:9pt;font-weight:bold;${F}">${esc(ref)}</td></tr></table>` : ''}</td></tr></table></td></tr>` : '';
  return `<table width="100%" cellpadding="0" cellspacing="0" bgcolor="#f3f5f8" style="width:100%;background:#f3f5f8"><tr><td align="center" style="padding:14px 8px">
  <table width="600" cellpadding="0" cellspacing="0" bgcolor="#ffffff" style="width:600px;background:#ffffff">
    <tr><td align="center" style="padding:16px 20px 4px"><img src="${logoSrc}" alt="Guru IT Solution" width="116" height="34" style="width:116px;height:34px;border:0"></td></tr>
    ${banner}
    <tr><td style="padding:14px 24px 6px;${F};color:#1f2937">${thaiFont(parts.join(''))}</td></tr>
    <tr><td style="padding:0 24px 14px"><table width="100%" cellpadding="0" cellspacing="0" style="width:100%"><tr><td style="border-top:1px solid #eceff3;padding-top:8px;font-size:8pt;color:#8a929e;text-align:center;${F}"><b style="color:#0f2a5c">Guru IT Solution Co., Ltd.</b> · 206/120 Metro Park Sathorn-Kanlapaphruek Village, Bang Wa, Phasi Charoen, Bangkok 10160<br>Tel 02 114 7328 · Support@guru-itsolution.com · www.guru-itsolution.com</td></tr></table></td></tr>
  </table></td></tr></table>`;
}
/* ดาวน์โหลดร่าง .eml แล้วสั่งเปิดใน Outlook คลาสสิกอัตโนมัติผ่านตัวช่วย (รุ่น 7+) · ไม่มีตัวช่วยรุ่นใหม่ → คืน false (ให้ผู้ใช้ดับเบิลคลิกไฟล์เอง) */
function deliverEml(blob: Blob, name: string, onOpen: (() => void) | null, onFail: (why?: string) => void): boolean {
  saveBlob(blob, name);
  if (/Windows/.test(navigator.userAgent) && !isPhone() && helperV() >= 7 && !EMBEDDED) {   // openeml มีตั้งแต่ตัวช่วยรุ่น 7 — รุ่นเก่ากว่ารุ่นล่าสุดก็เปิดได้ (ไม่ต้องรออัปเดต)
    toast('กำลังเปิด Outlook…', 6000);
    launchHelper(`guru-outlook://openeml?file=${encodeURIComponent(name)}`, onOpen, onFail);
    return true;
  }
  return false;
}
/* ร่างอีเมล .eml (Outlook Classic เปิดด้วยดับเบิลคลิก): เนื้อหา HTML แบบมีแบรนด์ (โลโก้ฝังในตัวเมล · แถบหัวเรื่อง · ตารางรายละเอียด) + แนบ PDF ได้ + ส่วนปฏิทิน (คำเชิญนัดประชุม) ได้ */
let logoCache = '';
async function logoB64() { if (!logoCache) logoCache = b64(new Uint8Array(await (await fetch('img/logo-old.png')).arrayBuffer())); return logoCache; }
async function composeEml(d0, files: { name: string; buf: ArrayBuffer }[] = [], ics = '') {
  const d = d0;   // ไม่ใส่ลายเซ็นเอง: Outlook ใส่ลายเซ็นของแต่ละคนให้อยู่แล้ว (ตั้งที่ ไฟล์ > ตัวเลือก > อีเมล > ลายเซ็น)
  const logo = await logoB64().catch(() => ''), id = Date.now().toString(36), mix = `=_m_${id}`, rel = `=_r_${id}`, alt = `=_a_${id}`, u = (s: string) => b64(new TextEncoder().encode(s));
  const txt = (type: string, s: string) => [`Content-Type: ${type}; charset=UTF-8`, 'Content-Transfer-Encoding: base64', '', wrap76(u(s))];
  return ['X-Unsent: 1', `To: ${d.to}`, ...(d.cc ? [`Cc: ${d.cc}`] : []), `Subject: =?UTF-8?B?${u(d.subject)}?=`, 'MIME-Version: 1.0', `Content-Type: multipart/mixed; boundary="${mix}"`, '',
    `--${mix}`, `Content-Type: multipart/related; boundary="${rel}"`, '',
    `--${rel}`, `Content-Type: multipart/alternative; boundary="${alt}"`, '',
    `--${alt}`, ...txt('text/plain', d.body.replace(/==(.+?)==/g, '$1')),
    `--${alt}`, ...txt('text/html', d.html || bodyHtml(d.body, d.subject)),
    ...(ics ? [`--${alt}`, ...txt('text/calendar; method=REQUEST', ics)] : []), `--${alt}--`,
    ...(logo ? [`--${rel}`, 'Content-Type: image/png; name="guru-it-logo.png"', 'Content-Transfer-Encoding: base64', 'Content-ID: <guru-logo>', 'Content-Disposition: inline; filename="guru-it-logo.png"', '', wrap76(logo)] : []), `--${rel}--`,
    ...files.flatMap(f => [`--${mix}`, `Content-Type: application/pdf; name="${f.name}"`, 'Content-Transfer-Encoding: base64', `Content-Disposition: attachment; filename="${f.name}"`, '', wrap76(b64(new Uint8Array(f.buf)))]), `--${mix}--`, ''].join('\r\n');
}
/* บันทึกว่าช่างกดส่งอีเมลยืนยันแล้ว (ปลดล็อกหน้าต่างบังคับ) — ใช้ได้เมื่อรัน migration 008 */
async function markMailed(id) {
  if (!mailGateOn) return;
  try { await api(`/tickets/${id}/mailed`, {}); await loadState(); } catch (e) { toast(e.message); return; }
  if (modalLock) { modalLock = false; closeModal(); }
  renderAll();
}
/* มือถือ: ส่งใบรายงานผ่านหน้าต่างแชร์ของเครื่อง (เลือก Outlook) แนบ PDF ได้
   navigator.share ต้องถูกเรียกทันทีที่ผู้ใช้แตะปุ่ม — ถ้ารอสร้าง PDF (โหลดไลบรารี + เรนเดอร์ หลายวินาที) ก่อน เบราว์เซอร์จะปฏิเสธ (NotAllowedError) และ Outlook ไม่เด้ง
   จึงสร้าง PDF ไว้ล่วงหน้า (mailPdfCache) แล้วให้ผู้ใช้แตะปุ่ม "ส่งทาง Outlook" อีกครั้งที่เรียกแชร์ทันที */
const mailPdfCache: Record<string, ArrayBuffer> = {}, mailPdfBusy: Record<string, Promise<ArrayBuffer>> = {};
const mailKey = tk => `${tk.id}|${tk.report.no}|${JSON.stringify(tk.report).length}`;
function prefetchMailPdf(id: string): Promise<ArrayBuffer> {
  const tk = tickets.find(x => x.id === id); if (!tk?.report) return Promise.reject(new Error('ยังไม่มีใบรายงาน'));
  const k = mailKey(tk);
  if (mailPdfCache[k]) return Promise.resolve(mailPdfCache[k]);
  return mailPdfBusy[k] ||= reportPdf(tk, 'en').then(buf => (mailPdfCache[k] = buf)).finally(() => { delete mailPdfBusy[k]; });
}
/* มือถือ: การแชร์/mailto ไม่ผ่านลายเซ็นของ Outlook (ลายเซ็นใส่ให้เฉพาะ Outlook บนคอมตอนเปิดร่าง) → ต่อท้ายลายเซ็นข้อความล้วนให้เอง */
const phoneSig = () => ['', 'Best Regards,', 'Guru IT Solution Co., Ltd.', '206/120 Metro Park Sathorn-Kanlapaphruek Village, Bang Wa, Phasi Charoen, Bangkok 10160', 'Tel: 02 114 7328 Ext. 101', 'Email: Helpdesk1@guru-itsolution.com', 'Web: www.guru-itsolution.com'].filter((x, i) => i < 2 || x).join('\n');
const pdfName = (tk, stamp = false) => `Service-Report_${tk.report.no}_${(enCust(tk.customer).replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 28) || 'Customer')}${stamp ? '_' + new Date().toTimeString().slice(0, 5).replace(':', '') + String(Date.now() % 100).padStart(2, '0') : ''}.pdf`;
function shareMailNow(id: string) {   // เรียกตรงจากการแตะปุ่มเท่านั้น: ห้ามมี await ก่อน navigator.share
  const tk = tickets.find(x => x.id === id), d = mailDraft(id), buf = tk?.report && mailPdfCache[mailKey(tk)];
  if (!d || !buf) return mailPhoneReady(id);
  const name = pdfName(tk), list = [new File([buf], name, { type: 'application/pdf' })];
  if (!navigator.share || !navigator.canShare?.({ files: list })) { saveBlob(pdfBlob(buf), name); mailtoReport(id); toast('แนบไฟล์ PDF ที่ดาวน์โหลดในอีเมล'); return markMailed(id); }
  return navigator.share({ files: list, title: d.subject, text: `${d.body}\n${phoneSig()}\n\nถึง: ${d.to}${d.cc ? `\nสำเนา: ${d.cc}` : ''}` })
    .then(() => markMailed(id))
    .catch(e => { if (e?.name === 'AbortError') return; mailPhoneReady(id, `เปิดหน้าต่างแชร์ไม่ได้ (${e?.name || 'error'}) — ดาวน์โหลด PDF แล้วแนบในอีเมลเอง หรือส่งโดยไม่แนบไฟล์`); });
}
async function mailPhoneReady(id: string, note = '') {
  logoB64().catch(() => {});   // เตรียมโลโก้ไว้ใส่ในเนื้อเมลที่คัดลอก
  const tk = tickets.find(x => x.id === id), d = mailDraft(id); if (!tk || !d) return;
  const head = `<div class="mh"><h3>ส่งอีเมลยืนยัน</h3>${modalLock ? '' : xbtn()}</div>`;
  if (!mailPdfCache[mailKey(tk)]) {
    openModal(`${head}<p class="hint" role="status">กำลังเตรียมใบรายงาน (PDF)… รอสักครู่ แล้วกดปุ่มส่ง</p>`);
    try { await prefetchMailPdf(id); } catch (e) { openModal(`${head}<p class="err">สร้าง PDF ไม่ได้: ${esc(e.message)}</p><div class="row end"><button class="btn primary" onclick="sendPlain('${id}')">ส่งโดยไม่แนบไฟล์</button></div>`); return; }
  }
  openModal(`${head}<p class="hint">เตรียมใบรายงาน (PDF) พร้อมแล้ว กดปุ่มด้านล่าง เลือก <b>Outlook</b> ในหน้าต่างแชร์ แล้วใส่ผู้รับตามด้านล่าง (สำเนา Support ใส่อัตโนมัติไม่ได้ ใส่เองในช่องสำเนา)</p>
    ${note ? `<p class="err">${esc(note)}</p>` : ''}
    <div class="card"><small>ผู้รับ</small><br><b style="word-break:break-all">${esc(d.to)}</b>${d.cc ? `<br><small>สำเนา: ${esc(d.cc)}</small>` : ''}</div>
    <div class="row end"><button class="btn" onclick="copyMailTo('${id}')">คัดลอกผู้รับ</button><button class="btn" onclick="shareMailNow('${id}')">ส่งแบบข้อความ</button><button class="btn primary" onclick="shareBrandedNow('${id}')">${ic('send', 16, 2)}ส่งแบบมีแบรนด์</button></div>
    <p class="hint">"ส่งแบบมีแบรนด์" = เนื้อเมลเหมือนบนคอม (โลโก้ ตาราง ลายเซ็น): แอปจะคัดลอกเนื้อเมลให้ แล้วเปิดหน้าต่างแชร์ เลือก Outlook แนบ PDF ให้เอง แตะค้างที่ช่องข้อความ เลือก "วาง"</p>
    <p class="hint" style="text-align:center"><a class="lnk" onclick="mailDownloadPdf('${id}')">ดาวน์โหลด PDF</a> · <a class="lnk" onclick="sendPlain('${id}')">ส่งโดยไม่แนบไฟล์</a></p>`);
}
/* มือถือ: ส่งเมลแบบมีแบรนด์เหมือนบนคอม — คัดลอกเนื้อเมล (HTML: โลโก้ แถบหัวเรื่อง ตาราง ลายเซ็น) ไว้ในคลิปบอร์ด แล้วเปิดหน้าต่างแชร์พร้อม PDF · ผู้ใช้เลือก Outlook แล้วแตะค้างช่องข้อความ → วาง
   (ต้องเรียกตรงจากการแตะปุ่ม: คัดลอกและแชร์ในจังหวะเดียวกัน ห้ามมี await) */
function shareBrandedNow(id: string) {
  const tk = tickets.find(x => x.id === id), d = mailDraft(id), buf = tk?.report && mailPdfCache[mailKey(tk)];
  if (!d || !buf) return mailPhoneReady(id);
  const html = bodyHtml(d.body, d.subject, logoCache ? `data:image/png;base64,${logoCache}` : `${location.origin}/img/logo-old.png`);
  try {
    navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([d.body], { type: 'text/plain' }) })])
      .then(() => toast('คัดลอกเนื้อเมลแล้ว — ในอีเมลแตะค้างที่ช่องข้อความแล้วเลือก "วาง"', 9000), () => toast('คัดลอกเนื้อเมลไม่ได้ — ใช้ปุ่ม "ส่งแบบข้อความ" แทน', 7000));
  } catch { toast('เบราว์เซอร์นี้คัดลอกเนื้อเมลแบบจัดรูปแบบไม่ได้ — ใช้ปุ่ม "ส่งแบบข้อความ" แทน', 7000); return; }
  const name = pdfName(tk), list = [new File([buf], name, { type: 'application/pdf' })];
  if (!navigator.share || !navigator.canShare?.({ files: list })) { saveBlob(pdfBlob(buf), name); toast('คัดลอกเนื้อเมลแล้ว และดาวน์โหลด PDF — เปิดอีเมล วางเนื้อเมล แล้วแนบ PDF', 9000); return markMailed(id); }
  return navigator.share({ files: list, title: d.subject }).then(() => markMailed(id))
    .catch(e => { if (e?.name === 'AbortError') return; mailPhoneReady(id, `เปิดหน้าต่างแชร์ไม่ได้ (${e?.name || 'error'})`); });
}
function copyMailTo(id: string) { const d = mailDraft(id); if (d) navigator.clipboard?.writeText(d.to).then(() => toast('คัดลอกอีเมลผู้รับแล้ว'), () => toast('คัดลอกไม่ได้ — จดผู้รับจากหน้าจอ')); }
function mailDownloadPdf(id: string) { const tk = tickets.find(x => x.id === id), buf = tk?.report && mailPdfCache[mailKey(tk)]; if (buf) { saveBlob(pdfBlob(buf), pdfName(tk)); toast('ดาวน์โหลด PDF แล้ว'); } }
async function sendConfirmMail(id, web: boolean | 'helper' = false) {
  const tk = tickets.find(x => x.id === id), d = mailDraft(id);
  if (!d) return;
  if (isPhone() && !web) return mailPdfCache[mailKey(tk)] ? shareBrandedNow(id) : mailPhoneReady(id);   // มือถือ: แชร์ต้องเรียกทันทีที่แตะ
  toast('กำลังเตรียมอีเมลและ PDF…');
  try {
    const no = tk.report.no, stamp = Date.now().toString(36);
    // แนบไฟล์เดียวเป็นภาษาอังกฤษ
    const files = [{ name: pdfName(tk), buf: await reportPdf(tk, 'en') }];
    if (web === true) { files.forEach(f => saveBlob(pdfBlob(f.buf), f.name)); outlookWebReport(id); toast('ลากไฟล์ PDF ที่ดาวน์โหลดแนบในอีเมล'); return markMailed(id); }
    if (/Windows/.test(navigator.userAgent) && web === 'helper') {   // ตัวช่วยเดิม (ข้อความธรรมดา) — ใช้เมื่อเลือกเอง · ค่าเริ่มต้นคือไฟล์ .eml แบบมีแบรนด์
      const names = [pdfName(tk, true)];
      saveBlob(pdfBlob(files[0].buf), names[0]);
      // เปิดได้ (ตัวช่วยตอบ / หน้าเสียโฟกัส) → ถือว่าทำขั้นตอนแล้ว · ไม่ตอบใน 12 วินาที → เสนอทางแก้ และยังไม่ปลดล็อก
      launchHelper(`guru-outlook://compose?to=${encodeURIComponent(d.to)}&cc=${encodeURIComponent(d.cc)}&subject=${encodeURIComponent(d.subject)}&body=${encodeURIComponent(d.body)}&file=${names[0]}`, () => markMailed(id), (why) => helperModal(id, why));
      return;
    }
    const emlName = `${no}-${stamp}.eml`;
    if (deliverEml(new Blob([await composeEml(d, files)], { type: 'message/rfc822' }), emlName, () => markMailed(id), () => emlModal(id, emlName))) return;   // ตัวช่วยรุ่นใหม่: เปิด Outlook ให้เอง
    emlModal(id, emlName, true);
  } catch (e) { toast(e.message); }
}
/* หน้าต่างหลังดาวน์โหลดร่างอีเมล: ดับเบิลคลิกไฟล์ .eml เพื่อเปิดใน Outlook คลาสสิก (ติดตั้งตัวช่วยรุ่นใหม่ = เปิดให้เองทุกครั้ง) */
function emlModal(id, emlName, fresh = false) {
  const tk = tickets.find(x => x.id === id), no = tk?.report?.no ?? '';
  openModal(`<div class="mh"><h3>ส่งอีเมลยืนยัน</h3>${modalLock ? '' : xbtn()}</div>
    <p class="hint">${fresh ? 'ดาวน์โหลดร่างอีเมลแล้ว' : 'เปิด Outlook อัตโนมัติไม่ได้'}: ${esc(emlName || no + '.eml')} (แนบ PDF ภาษาอังกฤษ)<br>เปิดไฟล์นี้จากรายการดาวน์โหลดของเบราว์เซอร์ (ดับเบิลคลิก) Outlook Classic จะเปิดร่างพร้อมผู้รับและไฟล์แนบ — ตรวจแล้วกดส่งได้เลย${/Windows/.test(navigator.userAgent) && !helperCached() ? '<br><b>อยากให้เปิด Outlook ให้เองทุกครั้ง (เลือกวิธีใดวิธีหนึ่ง):</b><br>① กด "ติดตั้ง/อัปเดตตัวช่วย" หนึ่งครั้ง<br>② ที่แถบดาวน์โหลดของ Edge/Chrome กด ⋯ ข้างไฟล์ .eml แล้วเลือก "เปิดไฟล์ประเภทนี้เสมอ" (ครั้งเดียว)' : ''}</p>
    <div class="row end"><button class="btn link" onclick="useOutlookWeb('${id}')">Outlook เว็บ</button>${/Windows/.test(navigator.userAgent) ? `<button class="btn" onclick="installHelper(() => useOutlookEml('${id}'))">ติดตั้ง/อัปเดตตัวช่วย</button>` : ''}<button class="btn primary" onclick="markMailed('${id}');${mailGateOn ? '' : 'closeModal()'}">เปิดร่างแล้ว</button></div>`);
}
/* ส่งแบบไม่แนบไฟล์ (ทางสำรองเมื่อสร้าง PDF ไม่ได้ เช่น ไม่มีอินเทอร์เน็ต) */
function sendPlain(id) { mailtoReport(id); markMailed(id); }

