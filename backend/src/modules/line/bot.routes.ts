import type http from 'node:http';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { pool, audit, inTx } from '../../database/pool.ts';
import { send, readJson, PHOTO_BODY, clientIp } from '../../common/http.ts';
import { currentUser } from '../../common/session.ts';
import { isManager } from '../../common/rules.ts';
import { parsePhotos } from '../photo/photo.service.ts';
import { openTicketTx } from '../ticket/ticket.service.ts';
import { notify, dispatchers } from '../notification/notification.service.ts';

/* บอท LINE (เซิร์ฟเวอร์ AI ภายนอก) ส่งเคสเข้าระบบ: ยืนยันตัวด้วย Bearer โทเคน (BOT_API_TOKEN ใน .env) · บอทส่งได้เฉพาะ "รายชื่อบริษัท" และ "เปิดเคส" เท่านั้น อ่านข้อมูลอื่นไม่ได้
   LINE ที่ทีมเคยยืนยันบริษัทแล้ว → เปิดงานทันที · ยังไม่เคย → เป็นเคส "รอยืนยันบริษัท" ให้หัวหน้าทีม/ผู้ดูแลเลือกบริษัท แล้วระบบจำไว้ครั้งต่อไป
   ชื่อบริษัทที่ลูกค้าพิมพ์เป็นแค่คำบอกเล่า ไม่ถือว่ายืนยันตัวตน */
const BOT = { id: 'ubot-line', name: 'LINE Bot', role: 'admin' };
const sha = s => createHash('sha256').update(String(s)).digest();
const botAuthed = req => {
  const want = process.env.BOT_API_TOKEN ?? '', got = /^Bearer (.+)$/.exec(String(req.headers.authorization ?? ''))?.[1] ?? '';
  return want.length >= 32 && timingSafeEqual(sha(want), sha(got));
};
const fails = new Map<string, { n: number; at: number }>();   // ใส่โทเคนผิดซ้ำจาก IP เดิม = ปิดชั่วคราว
const CATS = ['printer', 'install', 'other'], PRIOS = ['urgent', 'high', 'medium', 'low'];
const clip = (v, n) => String(v ?? '').trim().slice(0, n);
const caseId = () => 'LC-' + randomBytes(5).toString('hex');
const CASE_COLS = "id, line_user_id as \"lineUserId\", display_name as \"displayName\", company_text as \"companyText\", customer_id as \"customerId\", subject, detail, category, priority, ai_note as \"aiNote\", jsonb_array_length(photos) as photos, status, ticket_id as \"ticketId\", created_at as at";

async function openFor(c, cs, customerId, by) {
  const tid = await openTicketTx(by, { type: 'service', customerId, siteId: null, location: null, subject: cs.subject, category: cs.category, priority: cs.priority },
    [cs.detail, cs.ai_note ? `สรุปจากเอไอ: ${cs.ai_note}` : '', `แจ้งผ่าน LINE: ${cs.display_name ?? '-'}`].filter(Boolean).join('\n\n'), cs.photos ?? [], undefined, false);
  // งานจาก LINE ส่วนใหญ่เป็นงานรีโมท: ตั้งเป็นรีโมทไว้ก่อน = ไม่คิดเบี้ยเลี้ยง On-site (ใช้เก็บประวัติงานที่ทำให้ลูกค้า) · แอดมินเปลี่ยนเป็นไปหน้างานได้ภายหลังถ้าต้องไป
  if (tid) await pool.query("update tickets set work_mode = 'remote' where id = $1", [tid]);
  return tid;
}

export async function botRoutes(req: http.IncomingMessage, res: http.ServerResponse): Promise<boolean> {
  const url = req.url ?? '';
  // ส่งต่อ webhook ของ LINE ไปยังบอท (LINE_BOT_URL ใน .env เช่น http://192.168.78.60:8090/callback): ใช้แทน ngrok · ส่งตัวข้อความดิบและลายเซ็นต่อไปตามเดิม บอทตรวจลายเซ็นเอง
  if (req.method === 'POST' && url === '/api/line-bot/callback') {
    const target = process.env.LINE_BOT_URL;
    if (!target) return send(res, 503, { error: 'bot_not_configured' });
    const sig = req.headers['x-line-signature'];
    if (!sig || Array.isArray(sig)) return send(res, 401, { error: 'bad_signature' });
    const chunks: Buffer[] = []; let size = 0;
    for await (const c of req) { size += c.length; if (size > 200_000) return send(res, 413, { error: 'too_large' }); chunks.push(c); }
    try {
      const r = await fetch(target, { method: 'POST', headers: { 'content-type': 'application/json', 'x-line-signature': sig }, body: Buffer.concat(chunks), signal: AbortSignal.timeout(8000) });
      res.writeHead(r.status, { 'content-type': r.headers.get('content-type') ?? 'text/plain', 'cache-control': 'no-store' });
      res.end(await r.text()); return true;
    } catch (err) { console.error('line-bot forward:', (err as Error).message); return send(res, 502, { error: 'bot_unreachable' }); }
  }
  if (url.startsWith('/api/bot/')) {
    const ip = clientIp(req), f = fails.get(ip);
    if (f && f.n >= 10 && Date.now() - f.at < 600000) return send(res, 429, { error: 'too_many_attempts' });
    if (!botAuthed(req)) { fails.set(ip, { n: (f && Date.now() - f.at < 600000 ? f.n : 0) + 1, at: Date.now() }); return send(res, 401, { error: 'bad_token' }); }
    fails.delete(ip);
    if (req.method === 'GET' && url === '/api/bot/customers') {
      const { rows } = await pool.query("select id, name, to_jsonb(c)->>'eng_name' as \"engName\" from customers c where to_jsonb(c)->>'deleted_at' is null order by name");
      return send(res, 200, rows);
    }
    if (req.method === 'POST' && url === '/api/bot/cases') {
      const b = await readJson(req, PHOTO_BODY), lineUserId = clip(b.lineUserId, 64), subject = clip(b.subject, 140);
      if (!lineUserId || subject.length < 3) return send(res, 400, { error: 'invalid_case' });
      const cs = { id: caseId(), line_user_id: lineUserId, display_name: clip(b.displayName, 80) || null, company_text: clip(b.companyText, 120) || null, subject, detail: clip(b.detail, 4000) || null,
        category: CATS.includes(b.category) ? b.category : 'other', priority: PRIOS.includes(b.priority) ? b.priority : 'medium', ai_note: clip(b.aiNote, 1000) || null, photos: parsePhotos(b.photos) ?? [] };
      // ไม่ส่ง customerId มาก็ได้ — ใช้เป็น "ข้อเสนอ" ให้ทีมเห็นเท่านั้น ยังไม่เชื่อจนกว่าทีมยืนยัน
      const suggested = (await pool.query("select id from customers c where id = $1 and to_jsonb(c)->>'deleted_at' is null", [clip(b.customerId, 40)])).rows[0]?.id ?? null;
      const out = await inTx(async c => {
        const known = (await c.query("select lc.customer_id from line_contacts lc join customers x on x.id = lc.customer_id where lc.line_user_id = $1 and to_jsonb(x)->>'deleted_at' is null", [lineUserId])).rows[0]?.customer_id;
        if (known) {
          const tid = await openFor(c, cs, known, BOT);
          await c.query("insert into line_cases (id, line_user_id, display_name, company_text, customer_id, subject, detail, category, priority, ai_note, status, ticket_id) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'created',$11)",
            [cs.id, lineUserId, cs.display_name, cs.company_text, known, subject, cs.detail, cs.category, cs.priority, cs.ai_note, tid]);
          return tid ? { status: 'created', caseId: cs.id, ticketId: tid } : { status: 'error' };
        }
        await c.query("insert into line_cases (id, line_user_id, display_name, company_text, customer_id, subject, detail, category, priority, ai_note, photos) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)",
          [cs.id, lineUserId, cs.display_name, cs.company_text, suggested, subject, cs.detail, cs.category, cs.priority, cs.ai_note, JSON.stringify(cs.photos)]);
        await notify(c, await dispatchers(c), 'มีเรื่องจาก LINE รอยืนยันบริษัท', `${subject} · ${cs.company_text ?? cs.display_name ?? '-'}`, null, 'linecases');
        return { status: 'pending', caseId: cs.id };
      });
      return send(res, out.status === 'error' ? 400 : 200, out);
    }
    const m = /^\/api\/bot\/cases\/(LC-[0-9a-f]{10})$/.exec(url);
    if (req.method === 'GET' && m) {
      const { rows: [r] } = await pool.query("select status, ticket_id as \"ticketId\" from line_cases where id = $1", [m[1]]);
      return r ? send(res, 200, r) : send(res, 404, { error: 'not_found' });
    }
    return send(res, 404, { error: 'not_found' });
  }

  // ฝั่งทีมงาน: เคสจาก LINE ที่รอยืนยันบริษัท (หัวหน้าทีม/ผู้ดูแล)
  if (url === '/api/line-cases' || url.startsWith('/api/line-cases/')) {
    const me = await currentUser(req);
    if (!me) return send(res, 401, { error: 'not_signed_in' });
    if (!isManager(me)) return send(res, 403, { error: 'forbidden' });
    if (req.method === 'GET' && url === '/api/line-cases') {
      const { rows } = await pool.query(`select ${CASE_COLS} from line_cases where status = 'pending' order by created_at`);
      return send(res, 200, rows);
    }
    const a = /^\/api\/line-cases\/(LC-[0-9a-f]{10})\/(confirm|reject)$/.exec(url);
    if (req.method === 'POST' && a) {
      const b = await readJson(req);
      const out = await inTx(async c => {
        const { rows: [cs] } = await c.query("select * from line_cases where id = $1 and status = 'pending' for update", [a[1]]);
        if (!cs) return { code: 404, body: { error: 'not_found' } };
        if (a[2] === 'reject') {
          await c.query("update line_cases set status = 'rejected', decided_by = $2, decided_at = now() where id = $1", [cs.id, me.id]);
          await audit(c, me, `ปฏิเสธเคส LINE ${cs.id}`, cs.subject);
          return { code: 200, body: { ok: true } };
        }
        const cid = clip(b.customerId, 40);
        if (!(await c.query("select 1 from customers x where id = $1 and to_jsonb(x)->>'deleted_at' is null", [cid])).rowCount) return { code: 400, body: { error: 'invalid_customer' } };
        const tid = await openFor(c, cs, cid, BOT);
        if (!tid) return { code: 400, body: { error: 'invalid_case' } };
        await c.query("update line_cases set status = 'created', customer_id = $2, ticket_id = $3, decided_by = $4, decided_at = now() where id = $1", [cs.id, cid, tid, me.id]);
        // จำว่า LINE คนนี้เป็นของบริษัทนี้ — ครั้งต่อไปเปิดงานให้ทันที
        await c.query("insert into line_contacts (line_user_id, customer_id, display_name, created_by) values ($1,$2,$3,$4) on conflict (line_user_id) do update set customer_id = excluded.customer_id, display_name = excluded.display_name, created_by = excluded.created_by", [cs.line_user_id, cid, cs.display_name, me.id]);
        await audit(c, me, `ยืนยันเคส LINE ${cs.id} → ${tid}`, cs.subject);
        return { code: 200, body: { ok: true, ticketId: tid } };
      });
      return send(res, out.code, out.body);
    }
    return send(res, 404, { error: 'not_found' });
  }
  return false;
}
