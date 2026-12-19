// ทดสอบหน้าเว็บอัตโนมัติ (ไม่ต่อฐานข้อมูลจริง): เปิด Edge/Chrome แบบไม่มีหน้าต่าง → เข้าแต่ละบทบาท × จอมือถือ/คอม
// → เปิดทุกหน้า ทุกงาน ทุกใบรายงาน และกดทุกปุ่มบนหน้า → เก็บ HTML ที่วาดได้ + error ทุกขั้น
//   node tools/ui-test/run.mjs save base       เก็บผลเป็นต้นแบบ (ก่อนแก้โค้ด)
//   node tools/ui-test/run.mjs compare base    เทียบกับต้นแบบ: ต้องไม่มี error ใหม่ และหน้าจอเหมือนเดิมทุกขั้น
// ต้อง build หน้าเว็บก่อน (npm run build:web --prefix frontend) · ผลเก็บใน %TEMP%/guru-ui-test/<ชื่อ>
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { gzipSync, gunzipSync } from 'node:zlib';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startServer, apiLog } from './server.mjs';
import { NOW } from './fixture.mjs';

const [mode = 'save', name = 'base'] = process.argv.slice(2);
const PORT = 3299, DBG = 9333;
const OUT = join(tmpdir(), 'guru-ui-test');
const ROLES = (process.env.ROLES || 'admin,team_leader,technician,customer').split(',');
const VPS = Object.fromEntries(Object.entries({ mobile: { width: 390, height: 844, mobile: true }, desktop: { width: 1440, height: 900, mobile: false } }).filter(([k]) => !process.env.VPS || process.env.VPS.split(',').includes(k)));
const BROWSER = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/chromium', '/usr/bin/google-chrome'].find(existsSync);
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ทำงานในหน้าเว็บก่อนสคริปต์ของแอป: ล็อกเวลา + เลขสุ่ม (ผลเหมือนเดิมทุกครั้ง) · จด error · กล่องถาม/พิมพ์/เปิดหน้าต่างใหม่ไม่ทำอะไร
const INIT = `(() => {
  const NOW = ${NOW}, _D = Date;
  function FD(...a) { if (!new.target) return new _D(NOW).toString(); return a.length ? new _D(...a) : new _D(NOW); }
  FD.prototype = _D.prototype; FD.now = () => NOW; FD.parse = _D.parse; FD.UTC = _D.UTC; Object.setPrototypeOf(FD, _D); window.Date = FD;
  let s = 42; Math.random = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  window.__errs = [];
  addEventListener('error', e => { const t = e.target; if (t && t !== window && !/^(SCRIPT|LINK)$/.test(t.tagName)) return; __errs.push('error: ' + (e.message || (t && (t.src || t.href)))); }, true);
  addEventListener('unhandledrejection', e => __errs.push('rejection: ' + (e.reason && e.reason.message || e.reason)));
  const ce = console.error; console.error = (...a) => { __errs.push('console.error: ' + a.map(String).join(' ')); ce(...a); };
  // งานเบื้องหลังที่ตั้งเวลาเอง (ถามข้อมูลใหม่ทุก 3 วินาที ตรวจเวอร์ชัน เตือนนัด ฯลฯ) ทำงานคนละขั้นในแต่ละรอบ → ปิดไว้ให้ผลเทียบกันได้
  // ตั้งเวลาสั้น ๆ (< 1 วินาที เช่น แอนิเมชัน หน้าต่างเด้งตามหลัง) ยังทำงานปกติ · แจ้งเตือนเข้าเครื่องทดสอบแบบไม่มีหน้าต่างไม่ได้ จึงปิด
  const _st = window.setTimeout; window.setInterval = () => 0; window.setTimeout = (f, ms, ...a) => (ms >= 1000 ? 0 : _st(f, ms, ...a));
  try { delete window.PushManager; } catch {}
  // นับคำขอ API ที่ยังไม่ตอบ: หลังกดปุ่มรอจนครบก่อนเก็บหน้าจอ
  let inflight = 0; const _f = window.fetch; window.fetch = (...a) => { inflight++; return _f(...a).finally(() => { inflight--; }); }; window.__net = () => inflight;
  window.confirm = () => false; window.alert = () => {}; window.prompt = () => null; window.print = () => {}; window.open = () => null;
  try { localStorage.clear(); sessionStorage.clear(); } catch {}
})();`;

// ขั้นตอนในหน้าเว็บ: เปิดทุกหน้า → กดทุกปุ่มในหน้า (ข้ามปุ่มที่พาออกนอกเว็บ) → เปิดทุกงาน + กดปุ่มในงาน → เปิดใบรายงาน
const SCENARIO = `(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const out = [], ids = ['screen', 'tabbar', 'sheet', 'modalCard', 'doc', 'navDrawer'];
  // ตัดส่วนที่ขึ้นกับจังหวะเวลา ไม่ใช่เนื้อหา: คลาสแอนิเมชันเข้าหน้า (pg-enter/pg-swap) · ป้ายเลื่อนดูต่อ (data-ovx ตั้งใน requestAnimationFrame) · หน้าต่างที่ปิดแล้ว (HTML ค้างไว้ข้างใน)
  const norm = h => h.replace(/ pg-(enter|swap)\\b/g, '').replace(/ data-ovx="[^"]*"/g, '');
  const shown = i => i !== 'modalCard' || document.getElementById('modal')?.classList.contains('open');
  const snap = step => out.push({ step, html: ids.map(i => { const el = document.getElementById(i); return i + (!el ? '-' : !shown(i) ? '[ปิด]' : '[' + el.className + ']' + norm(el.innerHTML)); }).join('\\n'), errs: __errs.splice(0) });
  const tryRun = f => { try { f(); } catch (e) { __errs.push('step: ' + e.message); } };
  const settle = async () => { for (let i = 0; i < 80 && __net(); i++) await sleep(25); await sleep(40); };
  const reset = async t => { await settle(); tryRun(() => { modalLock = false; }); tryRun(closeModal); tryRun(closeDoc); tryRun(closeSheet); tryRun(() => toggleNav(false)); tryRun(() => { goTab(t === 'home' ? 'me' : 'home'); goTab(t); }); await sleep(60); };
  const SKIP = /location|logout|signOut|reload|download|print|\\.click\\(\\)|open\\(|share|navigator|copy|Voice|voice|camera|scan|ocr|OCR|file/i;
  const clicks = (root, max) => [...new Set([...document.querySelectorAll(root + ' [onclick]')].map(e => e.getAttribute('onclick')))].filter(c => c && !SKIP.test(c)).slice(0, max);
  const clickOn = (root, code) => { const el = document.querySelector(root + ' [onclick="' + CSS.escape(code).replace(/\\\\ /g, ' ') + '"]') || [...document.querySelectorAll(root + ' [onclick]')].find(e => e.getAttribute('onclick') === code); if (el) { window.name = 'ปุ่ม ' + code; el.click(); } return !!el; };
  snap('load');
  const screens = [...screensFor(currentUser)].sort();
  for (const t of screens) {
    await reset(t); snap('tab:' + t);
    for (const c of clicks('#screen', 60)) { await reset(t); if (clickOn('#screen', c)) { await sleep(120); await settle(); snap('tab:' + t + ' click:' + c); } }
  }
  await reset('home');
  tryRun(() => toggleNav(true)); await sleep(60); snap('nav');
  for (const c of clicks('#navDrawer', 40)) { await reset('home'); tryRun(() => toggleNav(true)); await sleep(30); if (clickOn('#navDrawer', c)) { await sleep(120); await settle(); snap('nav click:' + c); } }
  const vis = visibleTickets(currentUser).map(x => x.id).sort();
  for (const id of vis) {
    await reset('home'); tryRun(() => openTicket(id)); await sleep(120); await settle(); snap('ticket:' + id);
    for (const c of clicks('#sheet', 30)) { await reset('home'); tryRun(() => openTicket(id)); await sleep(60); if (clickOn('#sheet', c)) { await sleep(120); await settle(); snap('ticket:' + id + ' click:' + c); } }
  }
  for (const id of vis.filter(i => tickets.find(x => x.id === i)?.report)) { await reset('home'); tryRun(() => openReport(id)); await sleep(150); await settle(); snap('report:' + id); }
  for (const p of projects.map(x => x.id)) { await reset('projects'); tryRun(() => openProject(p)); await sleep(120); await settle(); snap('project:' + p); }
  await reset('home'); tryRun(() => openCreate()); await sleep(120); await settle(); snap('create');
  return out;
})()`;

function cdp(url) {
  const ws = new WebSocket(url); let n = 0; const wait = new Map();
  ws.onmessage = e => { const m = JSON.parse(e.data); const w = m.id && wait.get(m.id); if (w) { wait.delete(m.id); m.error ? w[1](new Error(m.error.message)) : w[0](m.result); } };
  const send = (method, params = {}, sessionId) => new Promise((res, rej) => { const id = ++n; wait.set(id, [res, rej]); ws.send(JSON.stringify({ id, method, params, sessionId })); });
  return new Promise((res, rej) => { ws.onopen = () => res({ send, close: () => ws.close() }); ws.onerror = rej; });
}

async function main() {
  if (!BROWSER) throw new Error('ไม่พบ Edge/Chrome');
  const dir = join(OUT, name); if (mode === 'save') mkdirSync(dir, { recursive: true });   // เขียนทับเฉพาะบทบาทที่รัน (ROLES=… ไม่ลบต้นแบบของบทบาทอื่น)
  const srv = await startServer(PORT);
  // เปิดเบราว์เซอร์ใหม่ทุกชุด (บทบาท × จอ): Edge ที่ใช้ต่อกันหลายชุดเคยปิดแท็บเองกลางทาง
  const launch = async () => {
    const profile = join(OUT, `profile-${process.pid}-${Date.now()}`);
    const br = spawn(BROWSER, ['--headless=new', `--remote-debugging-port=${DBG}`, `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--lang=th-TH', 'about:blank'], { stdio: 'ignore' });
    let ver; for (let i = 0; i < 50 && !ver; i++) { await sleep(200); ver = await fetch(`http://127.0.0.1:${DBG}/json/version`).then(r => r.json()).catch(() => null); }
    if (!ver) { br.kill(); throw new Error('เปิดเบราว์เซอร์ไม่ขึ้น'); }
    return { br, profile, c: await cdp(ver.webSocketDebuggerUrl) };
  };
  const stop = async b => { b.c.close(); b.br.kill(); await sleep(1500); try { rmSync(b.profile, { recursive: true, force: true, maxRetries: 5 }); } catch { /* Edge ยังจับไฟล์อยู่: ทิ้งโฟลเดอร์ชั่วคราวไว้ */ } };
  let fail = 0, steps = 0, diff = 0;
  try {
    const jobs = ROLES.flatMap(role => Object.entries(VPS).map(([vp, m]) => ({ role, vp, m, tries: 0 })));
    while (jobs.length) {
      const job = jobs.shift(), { role, vp, m } = job;
      const b = await launch(), c = b.c;
      try {
      const { targetId } = await c.send('Target.createTarget', { url: 'about:blank' });
      const { sessionId: s } = await c.send('Target.attachToTarget', { targetId, flatten: true });
      for (const d of ['Page.enable', 'Runtime.enable', 'Network.enable']) await c.send(d, {}, s);
      await c.send('Network.setCacheDisabled', { cacheDisabled: true }, s);
      await c.send('Network.setBypassServiceWorker', { bypass: true }, s);
      await c.send('Emulation.setTimezoneOverride', { timezoneId: 'Asia/Bangkok' }, s);
      await c.send('Emulation.setLocaleOverride', { locale: 'th-TH' }, s);
      await c.send('Emulation.setDeviceMetricsOverride', { width: m.width, height: m.height, deviceScaleFactor: 1, mobile: m.mobile }, s);
      await c.send('Emulation.setTouchEmulationEnabled', { enabled: m.mobile, maxTouchPoints: 5 }, s);
      await c.send('Page.addScriptToEvaluateOnNewDocument', { source: INIT }, s);
      await c.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/__as/${role}` }, s);
      let ok = false;
      for (let i = 0; i < 60 && !ok; i++) { await sleep(250); ok = (await c.send('Runtime.evaluate', { expression: "document.readyState === 'complete' && typeof currentUser !== 'undefined' && !!currentUser && !!document.querySelector('#tabbar .tab')", returnByValue: true }, s).catch(() => ({}))).result?.value === true; }
      await sleep(800);
      if (!ok) { console.log(`✖ ${role}/${vp}: หน้าเว็บโหลดไม่ขึ้น`); fail++; await c.send('Target.closeTarget', { targetId }); continue; }
      const r = await c.send('Runtime.evaluate', { expression: SCENARIO, awaitPromise: true, returnByValue: true, timeout: 900000 }, s).catch(async e => {
        await sleep(1500);   // หน้าเว็บเปลี่ยนไปหน้าอื่นกลางเทสต์: บอกว่าปุ่มไหนทำ (window.name อยู่รอดข้ามหน้า)
        const w = await c.send('Runtime.evaluate', { expression: 'location.href + " ← " + window.name', returnByValue: true }, s).catch(() => null);
        return { exceptionDetails: { text: e.message + ' · ' + (w?.result?.value ?? '?') } };
      });
      await c.send('Target.closeTarget', { targetId }).catch(() => {});
      // Edge แบบไม่มีหน้าต่างบางครั้งปิดแท็บเองกลางทาง (เกิดไม่ซ้ำที่เดิม) → ลองใหม่ 1 ครั้ง
      if (r.exceptionDetails && /navigated or closed/.test(r.exceptionDetails.text ?? '') && !job.tries) { console.log(`  ↻ ${role}/${vp}: แท็บปิดกลางทาง (${r.exceptionDetails.text}) ลองใหม่`); jobs.unshift({ ...job, tries: 1 }); continue; }
      if (r.exceptionDetails) { console.log(`✖ ${role}/${vp}: ${r.exceptionDetails.exception?.description || r.exceptionDetails.text}`); fail++; continue; }
      const res = r.result.value, file = join(dir, `${role}-${vp}.json.gz`);
      steps += res.length;
      const errs = res.filter(x => x.errs.length);
      for (const e of errs) for (const m of e.errs) { console.log(`  error ${role}/${vp} [${e.step}] ${m.slice(0, 200)}`); }
      fail += errs.length;
      if (mode === 'save') { writeFileSync(file, gzipSync(JSON.stringify(res))); console.log(`• ${role}/${vp}: ${res.length} ขั้น · error ${errs.length}`); continue; }
      if (!existsSync(file)) { console.log(`✖ ไม่มีต้นแบบ ${file}`); fail++; continue; }
      const base = JSON.parse(gunzipSync(readFileSync(file)));
      const B = new Map(base.map(x => [x.step, x.html])), N = new Map(res.map(x => [x.step, x.html]));
      let d = 0;
      for (const [k, v] of B) {
        if (!N.has(k)) { d++; if (d <= 5) console.log(`  หายไป ${role}/${vp} [${k}]`); continue; }
        if (N.get(k) !== v) { d++; const a = N.get(k); let i = 0; while (i < v.length && v[i] === a[i]) i++;
          if (d <= 5) console.log(`  ต่าง ${role}/${vp} [${k}] ตำแหน่ง ${i}\n    เดิม: ${JSON.stringify(v.slice(Math.max(0, i - 60), i + 100))}\n    ใหม่: ${JSON.stringify(a.slice(Math.max(0, i - 60), i + 100))}`); }
      }
      for (const k of N.keys()) if (!B.has(k)) { d++; if (d <= 5) console.log(`  ขั้นใหม่ ${role}/${vp} [${k}]`); }
      diff += d;
      console.log(`${d || errs.length ? '✖' : '✔'} ${role}/${vp}: ${res.length} ขั้น · ต่างจากต้นแบบ ${d} · error ${errs.length}`);
      } finally { await stop(b); }
    }
  } finally { srv.close(); }
  if (process.env.APILOG) console.log('API ที่ถูกเรียก:', [...new Set(apiLog.map(x => x.replace(/[?].*/, '').replace(/T-\d+|LC-\w+|\/[A-Z]\d+\b/g, ':id')))].sort().join(' · '));
  console.log(`\nรวม ${steps} ขั้น · error ${fail}${mode === 'compare' ? ` · หน้าจอต่างจากต้นแบบ ${diff}` : ''}`);
  console.log(fail || diff ? 'ผล: ไม่ผ่าน' : 'ผล: ผ่าน');
  process.exit(fail || diff ? 1 : 0);
}
main().catch(e => { console.error(e); process.exit(2); });
