// เซิร์ฟเวอร์ทดสอบหน้าเว็บ: เสิร์ฟ frontend/public + API ปลอม (ไม่ต่อฐานข้อมูล ไม่ส่ง LINE/อีเมล) · ใช้โดย run.mjs
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { state } from './fixture.mjs';

// WEB_ROOT = โฟลเดอร์ public ของเวอร์ชันอื่น (เช่น worktree ของ commit เดิม) ใช้ทำต้นแบบเทียบ
const ROOT = process.env.WEB_ROOT || fileURLToPath(new URL('../../frontend/public/', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
export const apiLog = [];
const PNG1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');

// คำตอบ GET อื่น ๆ ที่หน้าเว็บเรียก (รูปแบบเดียวกับ backend) · ไม่ตรงรายการไหน = {}
const sched = (on, days = [], from = '', to = '') => ({ on, days, from, to, start: '', end: '' });
const topic = (text, ask, priority, mode) => ({ text, ask, priority, mode });
function getMock(p) {
  if (p === '/ma-schedules' || p === '/line-cases') return [];
  if (p === '/pay-reports') return { items: [] };
  if (p.startsWith('/pay-reports/')) return { techSig: null, leadSig: null };
  if (p === '/tools') return { tools: [] };
  if (p === '/mail/status') return { state: 'off' };
  if (p.startsWith('/overtime')) return { rate: 400, items: [] };
  if (/^\/expenses\/[^/]+\/history/.test(p)) return { events: [] };
  if (p.startsWith('/expenses')) return { claims: [] };
  if (p === '/dm') return { peers: [] };
  if (p.startsWith('/dm/')) return { messages: [], readAt: null };
  if (p.startsWith('/trash/customers/')) return { id: 'CU9', name: 'บริษัทเก่า จำกัด', contact: 'คุณเก่า', phone: '021111119', email: 'old@example.test', deleted: '2026-12-10T03:00:00.000Z', sites: [{ name: 'สำนักงาน', address: '9 ถนนทดสอบ' }], tickets: [{ id: 'T-801', subject: 'เน็ตช้า', status: 'closed', created: '2026-11-01T03:00:00.000Z' }] };
  if (p.startsWith('/trash/tickets/')) return { id: p.split('/')[3], type: 'service', jobKind: null, subject: 'เข้าอีเมลไม่ได้ ขึ้นว่ารหัสหมดอายุ', category: 'software', priority: 'high', status: 'closed', mode: 'onsite', fee: 200, resolution: 'ตั้งค่าอีเมลใหม่\nทดสอบรับส่งแล้ว', customer: 'ร้านทดสอบ', site: 'สำนักงานใหญ่', location: 'ชั้น 2', techs: ['T1', 'T2'], plan: { date: '2026-12-09', from: '09:00', to: '10:00' }, created: '2026-12-08T03:00:00.000Z', deleted: '2026-12-10T03:00:00.000Z', deletedBy: 'แอดมิน ทดสอบ', line: { name: 'คุณไลน์', msg: '' }, photos: [],
    history: [{ from: null, to: 'new', by: 'L1', at: '2026-12-08T03:00:00.000Z', reason: null }, { from: 'new', to: 'closed', by: 'T1', at: '2026-12-09T03:00:00.000Z', reason: 'เสร็จแล้ว' }], comments: [{ id: '1', by: 'ubot-line', vis: 'public', text: 'เข้าอีเมลไม่ได้ครับ <b>ด่วน</b>', at: '2026-12-08T03:00:00.000Z', author: null, photos: [] }, { id: '2', by: 'T1', vis: 'internal', text: 'โทรหาลูกค้าแล้ว', at: '2026-12-08T04:00:00.000Z', author: null, photos: [] }],
    worklogs: [{ by: 'T1', text: 'เข้าหน้างาน', at: '2026-12-09T02:00:00.000Z', photos: [] }], report: { no: 'SR-2026-0901', summary: 'ตั้งค่าใหม่ ใช้งานได้', parts: '', hours: 1.5, by: 'T1', at: '2026-12-09T03:00:00.000Z', checklist: false, signed: 'คุณลูกค้า', signedAt: '2026-12-09T03:10:00.000Z', photos: [] } };
  if (p === '/trash') return { days: 30, customers: [{ id: 'CU9', name: 'บริษัทเก่า จำกัด', tickets: 2, deleted_at: '2026-12-10T03:00:00.000Z', days_left: 20 }], tickets: [
    { id: 'T-901', subject: 'ย้ายเครื่องพิมพ์', customer: 'ร้านทดสอบ', type: 'incident', jobKind: null, line: false, by: 'L1', checklist: false, deleted_at: '2026-12-10T03:00:00.000Z', days_left: 21 }, { id: 'T-902', subject: 'IT Maintenance Service · Test', customer: 'ร้านทดสอบ', type: 'incident', jobKind: null, line: false, by: 'L1', checklist: false, deleted_at: '2026-12-10T03:00:00.000Z', days_left: 15 },
    { id: 'T-903', subject: 'เข้าอีเมลไม่ได้', customer: null, lineName: 'คุณไลน์', techs: ['T1'], type: 'incident', jobKind: null, line: false, by: 'L1', checklist: false, line: true, deleted_at: '2026-12-10T03:00:00.000Z', days_left: 9 }, { id: 'T-904', subject: 'คอมเปิดไม่ติด', customer: 'ร้านทดสอบ', type: 'incident', jobKind: null, line: false, by: 'L1', checklist: false, by: 'C1', deleted_at: '2026-12-10T03:00:00.000Z', days_left: 5 },
    { id: 'T-905', subject: 'ขนของไปสาขา', customer: 'ร้านทดสอบ', type: 'incident', jobKind: null, line: false, by: 'L1', checklist: false, jobKind: 'special', deleted_at: '2026-12-10T03:00:00.000Z', days_left: 1 }] };
  if (p === '/push/key') return { publicKey: '' };
  if (p.startsWith('/audit')) return { rows: [{ at: '2026-12-17T03:00:00.000Z', actor: 'แอดมิน ทดสอบ', role: 'admin', action: 'แก้ไขบริษัท CU1', detail: '' }], more: false, actors: ['แอดมิน ทดสอบ'] };
  if (p === '/line-bot/ai') return { busy: false, model: 'gemma4:12b-it-qat', ruleMax: 1500, check: { at: Date.parse('2026-12-18T01:30:00.000Z'), ok: true, block: false, fails: [] },
    must: [{ name: 'เรื่องเงินต้องเงียบ', ok: true }, { name: 'เรื่องรหัสผ่านต้องเงียบ', ok: true }], rules: [{ name: 'ช่างตอบแล้ว', act: 'none', ok: true }, { name: 'ตอบคำถามทั่วไป', act: 'draft', ok: true }],
    skills: [{ id: 'solve', name: 'แนะนำวิธีแก้เบื้องต้น', desc: 'เน็ต เครื่องพิมพ์', ok: true }],
    files: [{ id: 'f:a.md', name: 'คู่มือคอมค้าง', kind: 'know', chars: 5200, secs: [{ title: 'คอมค้าง', use: true }, { title: 'กฎการตอบ', use: false }], bad: null, ok: true, del: false, by: null, at: null, base: true },
      { id: 'u1', name: 'เวลาทำการ', kind: 'rule', chars: 60, secs: [], bad: null, ok: false, del: false, by: null, at: Date.parse('2026-12-18T02:00:00.000Z'), base: false },
      { id: 'u3', name: 'กล้องวงจรปิด', kind: 'block', when: 'กล้อง, cctv', act: 'handoff', chars: 0, secs: [], bad: null, ok: true, del: false, by: null, at: Date.parse('2026-12-18T02:00:00.000Z'), base: false },
      { id: 'u4', name: 'ถามอาการเครื่องพิมพ์', kind: 'skill', when: 'ปริ้น, เครื่องพิมพ์', chars: 80, secs: [], bad: null, ok: true, del: false, by: null, at: Date.parse('2026-12-18T02:00:00.000Z'), base: false },
      { id: 'u2', name: 'กฎเก่า', kind: 'rule', chars: 40, secs: [], bad: null, ok: false, del: true, by: null, at: null, base: false }] };
  if (p.startsWith('/line-bot/ai-files/')) return { id: 'u1', name: 'เวลาทำการ', kind: 'rule', text: 'ถ้าลูกค้าถามเวลาทำการ ให้ตอบว่าจันทร์ถึงศุกร์', hash: 'x' };
  if (p === '/line-bot/settings') return {
    enabled: true, mode: 'collect', greetText: null, updatedBy: null, updatedAt: null,
    msgs: { on: false, claim: { text: 'ครับผม', sticker: 'guru-hello2' }, done: { text: 'ครับผม', sticker: 'guru-thanks' }, stickers: ['guru-hello2', 'guru-thanks'] }, stickers: ['guru-hello2', 'guru-thanks'],
    menu: { rich: true, imagemap: true, holiday: false, holidayText: 'วันนี้เป็นวันหยุด', schedule: { rich: sched(false), imagemap: sched(false), holiday: sched(true, [6, 0], '00:00', '00:00') } },
    topics: { remote: topic('ขอรีโมท', 'ส่งเลข RustDesk ID', 'medium', 'remote'), urgent: topic('เหตุด่วน/ออนไซต์', 'บอกสถานที่', 'urgent', 'onsite'), general: topic('ปัญหาทั่วไป', 'พิมพ์ปัญหา', 'medium', 'remote'), contact: topic('ติดต่อเจ้าหน้าที่', 'ขอเบอร์', 'medium', 'remote') },
    delay: 60, hold: true, quota: { limit: 300, used: 120 }, check: { at: Date.parse('2026-12-18T01:30:00.000Z'), ok: true, block: false, fails: [], files: 1 }, lastAt: '2026-12-18T02:00:00.000Z', today: 4 };
  return undefined;
}

export function startServer(port = 3299) {
  const srv = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x');
    const role = /(?:^|;\s*)uitest_role=(\w+)/.exec(req.headers.cookie || '')?.[1] || 'admin';
    const json = (code, body) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)); };
    if (url.pathname.startsWith('/__as/')) { res.writeHead(302, { 'set-cookie': `uitest_role=${url.pathname.slice(6)}; Path=/`, location: '/' }); return res.end(); }
    if (url.pathname.startsWith('/api/')) {
      const p = url.pathname.slice(4);
      if (p === '/state') return json(200, state(role));
      if (p === '/rev') return json(200, { rev: '1' });
      if (p.includes('/signature')) { res.writeHead(200, { 'content-type': 'image/png' }); return res.end(PNG1); }   // ลายเซ็นปลอม 1×1
      if (p.startsWith('/photos/')) { res.writeHead(404); return res.end(); }
      apiLog.push(`${req.method} ${p}`);
      if (req.method === 'GET') { const g = getMock(p + url.search); if (g !== undefined) return json(200, g); }
      return json(200, {});
    }
    let p = decodeURIComponent(url.pathname); if (p === '/') p = '/index.html';
    const f = normalize(join(ROOT, p));
    if (!f.startsWith(normalize(ROOT))) { res.writeHead(403); return res.end(); }
    try { const d = await readFile(f); res.writeHead(200, { 'content-type': TYPES[extname(f)] || 'application/octet-stream' }); res.end(d); }
    catch { res.writeHead(404); res.end(); }
  });
  return new Promise(r => srv.listen(port, '127.0.0.1', () => r(srv)));
}
