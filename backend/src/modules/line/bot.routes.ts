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
const CASE_COLS = "id, line_user_id as \"lineUserId\", display_name as \"displayName\", company_text as \"companyText\", customer_id as \"customerId\", subject, detail, category, priority, ai_note as \"aiNote\", group_name as \"groupName\", jsonb_array_length(photos) as photos, status, ticket_id as \"ticketId\", created_at as at";

/* เทียบชื่อกลุ่ม/ชื่อที่ลูกค้าพิมพ์ กับชื่อบริษัทในระบบ (ไทย + อังกฤษ): ตัดช่องว่าง เครื่องหมาย และคำนำ/ท้ายชื่อนิติบุคคลออกก่อน
   ได้ผู้ถูกเสนอเพียงรายเดียวเท่านั้น (ถ้าคลุมเครือ = ไม่เดา) · ใช้เป็น "ข้อเสนอ" ให้ทีมกดยืนยัน ไม่ผูกอัตโนมัติ เพราะใครก็ตั้งชื่อกลุ่มให้เหมือนบริษัทอื่นได้ */
const normCo = (v: unknown) => String(v ?? '').toLowerCase()
  .replace(/\(มหาชน\)|บริษัท|ห้างหุ้นส่วนจำกัด|หจก\.?|จำกัด|บจก\.?|มูลนิธิ|public company|company limited|co\.?,? ?ltd\.?|limited|corporation|corp\.?|\bltd\.?|\bco\.?\b|\binc\.?/g, '')
  .replace(/[\s.,()\-_'"“”‘’/&]+/g, '');
async function matchCompany(text: unknown): Promise<string | null> {
  const t = normCo(text); if (t.length < 3) return null;
  const { rows } = await pool.query("select id, name, to_jsonb(c)->>'eng_name' as eng from customers c where to_jsonb(c)->>'deleted_at' is null");
  const exact = new Set<string>(), part = new Set<string>();
  for (const r of rows) for (const n of [normCo(r.name), normCo(r.eng)]) {
    if (n.length < 3) continue;
    if (n === t) exact.add(r.id); else if (t.length >= 4 && n.length >= 4 && (n.includes(t) || t.includes(n))) part.add(r.id);
  }
  if (exact.size === 1) return [...exact][0];
  if (!exact.size && part.size === 1) return [...part][0];
  return null;
}

/* แผงควบคุมเอไอ: collect = ดึงข้อมูลเข้าระบบอย่างเดียว ไม่ตอบลูกค้า · greet = ตอบรับ/ทักทายสั้น ๆ · normal = ตอบคำถามทั่วไป ไม่แก้ปัญหาเอง · full = แก้ปัญหาเบื้องต้นและปิดเรื่องเองได้ */
const MODES = ['collect', 'greet', 'normal', 'full'];
const DEF_SET = { enabled: true, mode: 'collect', greetText: null, updatedBy: null, updatedAt: null };
async function botSettings() {
  const { rows: [r] } = await pool.query('select enabled, mode, greet_text as "greetText", updated_by as "updatedBy", updated_at as "updatedAt" from bot_settings where id = 1').catch(() => ({ rows: [] as any[] }));
  return r ?? DEF_SET;
}
const forBot = s => ({ enabled: s.enabled, mode: s.mode, greetText: s.greetText, allowGreet: s.enabled && s.mode !== 'collect', allowReply: s.enabled && ['normal', 'full'].includes(s.mode), allowSolve: s.enabled && s.mode === 'full' });

async function openFor(c, cs, customerId, by) {
  const tid = await openTicketTx(by, { type: 'service', customerId, siteId: null, location: null, subject: cs.subject, category: cs.category, priority: cs.priority },
    [cs.detail, cs.ai_note ? `สรุปจากเอไอ: ${cs.ai_note}` : '', `แจ้งผ่าน LINE: ${cs.display_name ?? '-'}`].filter(Boolean).join('\n\n'), cs.photos ?? [], undefined, !!cs.by_bot);
  // งานจาก LINE ส่วนใหญ่เป็นงานรีโมท: ตั้งเป็นรีโมทไว้ก่อน = ไม่คิดเบี้ยเลี้ยง On-site (ใช้เก็บประวัติงานที่ทำให้ลูกค้า) · แอดมินเปลี่ยนเป็นไปหน้างานได้ภายหลังถ้าต้องไป
  if (tid) await pool.query("update tickets set work_mode = 'remote' where id = $1", [tid]);
  // บอทแก้ให้ลูกค้าแล้ว: บันทึกปัญหา + วิธีแก้ในทริกเก็ต แล้วปิดงาน (ยังนับเป็นหนึ่งครั้งที่ลูกค้าขอความช่วยเหลือ)
  if (tid && cs.by_bot) {
    await pool.query("insert into comments (ticket_id, by_user, vis, text) values ($1,$2,'public',$3)", [tid, by.id, `แก้ไขโดยบอท LINE\nวิธีแก้: ${cs.solution || 'บอทตอบวิธีแก้เบื้องต้นให้ลูกค้าแล้ว'}`]);
    await pool.query("update tickets set status = 'closed', version = version + 1 where id = $1", [tid]);
    await pool.query("insert into ticket_history (ticket_id, from_status, to_status, by_user, reason) values ($1,'new','closed',$2,'แก้โดยบอท LINE')", [tid, by.id]);
  }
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
      const raw = Buffer.concat(chunks);
      // log เฉพาะชนิดเหตุการณ์ (ไม่เก็บตัวข้อความลูกค้า) เพื่อดูว่าข้อความจาก LINE มาถึงและบอทรับหรือไม่
      let kinds = '?'; try { kinds = (JSON.parse(raw.toString()).events ?? []).map(e => `${e.type}/${e.message?.type ?? '-'}/${e.source?.type ?? '-'}`).join(',') || 'none'; } catch { /* ไม่ใช่ JSON */ }
      const r = await fetch(target, { method: 'POST', headers: { 'content-type': 'application/json', 'x-line-signature': sig }, body: raw, signal: AbortSignal.timeout(8000) });
      console.log(`line-bot webhook: [${kinds}] → bot ${r.status}`);
      res.writeHead(r.status, { 'content-type': r.headers.get('content-type') ?? 'text/plain', 'cache-control': 'no-store' });
      res.end(await r.text()); return true;
    } catch (err) { console.error('line-bot forward:', (err as Error).message); return send(res, 502, { error: 'bot_unreachable' }); }
  }
  if (url.startsWith('/api/bot/')) {
    const ip = clientIp(req), f = fails.get(ip);
    if (f && f.n >= 10 && Date.now() - f.at < 600000) return send(res, 429, { error: 'too_many_attempts' });
    if (!botAuthed(req)) { console.log(`bot api: ${req.method} ${url.split('?')[0]} → 401 bad token`); fails.set(ip, { n: (f && Date.now() - f.at < 600000 ? f.n : 0) + 1, at: Date.now() }); return send(res, 401, { error: 'bad_token' }); }
    fails.delete(ip);
    console.log(`bot api: ${req.method} ${url.split('?')[0]}`);
    if (req.method === 'GET' && url === '/api/bot/customers') {
      const { rows } = await pool.query("select id, name, to_jsonb(c)->>'eng_name' as \"engName\" from customers c where to_jsonb(c)->>'deleted_at' is null order by name");
      return send(res, 200, rows);
    }
    if (req.method === 'GET' && url === '/api/bot/settings') return send(res, 200, forBot(await botSettings()));
    if (req.method === 'POST' && url === '/api/bot/cases') {
      const b = await readJson(req, PHOTO_BODY), lineUserId = clip(b.lineUserId, 64), subject = clip(b.subject, 140);
      if (!lineUserId || subject.length < 3) return send(res, 400, { error: 'invalid_case' });
      const cs = { id: caseId(), line_user_id: lineUserId, display_name: clip(b.displayName, 80) || null, company_text: clip(b.companyText, 120) || null, subject, detail: clip(b.detail, 4000) || null,
        group_id: clip(b.groupId, 64) || null, group_name: clip(b.groupName, 150) || null, category: CATS.includes(b.category) ? b.category : 'other', priority: PRIOS.includes(b.priority) ? b.priority : 'medium', ai_note: clip(b.aiNote, 1000) || null, by_bot: b.botSolved === true, solution: clip(b.solution, 4000) || null, photos: parsePhotos(b.photos) ?? [] };
      if (cs.by_bot && !forBot(await botSettings()).allowSolve) cs.by_bot = false;   // โหมดที่ไม่อนุญาตให้บอทแก้เอง: เปิดเป็นงานให้ทีมดูแลแทน
      // ไม่ส่ง customerId มาก็ได้ — ใช้เป็น "ข้อเสนอ" ให้ทีมเห็นเท่านั้น ยังไม่เชื่อจนกว่าทีมยืนยัน
      const given = (await pool.query("select id from customers c where id = $1 and to_jsonb(c)->>'deleted_at' is null", [clip(b.customerId, 40)])).rows[0]?.id ?? null;
      const suggested = (cs.group_id || cs.group_name ? await matchCompany(cs.group_name) : null) ?? given ?? (await matchCompany(cs.company_text));
      const out = await inTx(async c => {
        const knownGroup = cs.group_id ? (await c.query("select g.customer_id from line_groups g join customers x on x.id = g.customer_id where g.group_id = $1 and to_jsonb(x)->>'deleted_at' is null", [cs.group_id])).rows[0]?.customer_id : null;
        const known = knownGroup ?? (cs.group_id ? null : (await c.query("select lc.customer_id from line_contacts lc join customers x on x.id = lc.customer_id where lc.line_user_id = $1 and to_jsonb(x)->>'deleted_at' is null", [lineUserId])).rows[0]?.customer_id);
        if (known) {
          const tid = await openFor(c, cs, known, BOT);
          await c.query("insert into line_cases (id, line_user_id, display_name, company_text, customer_id, subject, detail, category, priority, ai_note, status, ticket_id, group_id, group_name, by_bot, solution) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'created',$11,$12,$13,$14,$15)",
            [cs.id, lineUserId, cs.display_name, cs.company_text, known, subject, cs.detail, cs.category, cs.priority, cs.ai_note, tid, cs.group_id, cs.group_name, cs.by_bot, cs.solution]);
          return tid ? { status: 'created', caseId: cs.id, ticketId: tid } : { status: 'error' };
        }
        await c.query("insert into line_cases (id, line_user_id, display_name, company_text, customer_id, subject, detail, category, priority, ai_note, photos, group_id, group_name, by_bot, solution) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)",
          [cs.id, lineUserId, cs.display_name, cs.company_text, suggested, subject, cs.detail, cs.category, cs.priority, cs.ai_note, JSON.stringify(cs.photos), cs.group_id, cs.group_name, cs.by_bot, cs.solution]);
        await notify(c, await dispatchers(c), 'มีเรื่องจาก LINE รอยืนยันบริษัท', `${subject} · ${cs.group_name ?? cs.company_text ?? cs.display_name ?? '-'}`, null, 'linecases');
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

  // แผงควบคุมเอไอ (หัวหน้าทีม/ผู้ดูแล)
  if (url === '/api/line-bot/settings') {
    const me = await currentUser(req);
    if (!me) return send(res, 401, { error: 'not_signed_in' });
    if (!isManager(me)) return send(res, 403, { error: 'forbidden' });
    if (req.method === 'GET') {
      const { rows: [last] } = await pool.query('select max(created_at) as at, count(*) filter (where created_at > now() - interval \'1 day\')::int as day from line_cases');
      return send(res, 200, { ...(await botSettings()), lastAt: last?.at ?? null, today: last?.day ?? 0 });
    }
    if (req.method === 'PUT' || req.method === 'POST') {
      if (me.role !== 'admin') return send(res, 403, { error: 'forbidden' });   // เปลี่ยนโหมดเอไอได้เฉพาะผู้ดูแลระบบ
      const b = await readJson(req);
      if (!MODES.includes(b.mode)) return send(res, 400, { error: 'invalid_mode' });
      const enabled = b.enabled !== false, greet = clip(b.greetText, 500) || null;
      await inTx(async c => {
        await c.query("insert into bot_settings (id, enabled, mode, greet_text, updated_by, updated_at) values (1,$1,$2,$3,$4,now()) on conflict (id) do update set enabled = excluded.enabled, mode = excluded.mode, greet_text = excluded.greet_text, updated_by = excluded.updated_by, updated_at = now()", [enabled, b.mode, greet, me.id]);
        await audit(c, me, 'ตั้งค่าเอไอ LINE', `${enabled ? 'เปิด' : 'ปิด'} · โหมด ${b.mode}`);
      });
      return send(res, 200, await botSettings());
    }
    return send(res, 405, { error: 'method' });
  }
  // ช่างรับงานจาก LINE ที่ยังไม่มีคนรับเอง (ใครว่างก็รับได้ · คนแรกที่กดได้งาน)
  const cl = /^\/api\/line-tickets\/(T-\d+)\/claim$/.exec(url);
  if (req.method === 'POST' && cl) {
    const me = await currentUser(req);
    if (!me) return send(res, 401, { error: 'not_signed_in' });
    if (me.role !== 'technician' && !isManager(me)) return send(res, 403, { error: 'forbidden' });
    const out = await inTx(async c => {
      const r = await c.query(`update tickets t set assignee_id = $2, status = 'assigned', version = version + 1
        where t.id = $1 and t.status = 'new' and t.assignee_id is null and to_jsonb(t)->>'deleted_at' is null and exists (select 1 from line_cases lc where lc.ticket_id = t.id) returning subject`, [cl[1], me.id]);
      if (!r.rowCount) return false;
      await c.query("insert into ticket_history (ticket_id, from_status, to_status, by_user, reason) values ($1,'new','assigned',$2,$3)", [cl[1], me.id, `${me.name} รับงานเอง (LINE)`]);
      await audit(c, me, `รับงาน LINE ${cl[1]}`, r.rows[0].subject);
      await notify(c, (await dispatchers(c)).filter(x => x !== me.id), `${me.name} รับงานจาก LINE แล้ว`, r.rows[0].subject, cl[1]);
      return true;
    });
    return out ? send(res, 200, { ok: true }) : send(res, 409, { error: 'already_taken' });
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
        if (cs.group_id) await c.query("insert into line_groups (group_id, group_name, customer_id, created_by) values ($1,$2,$3,$4) on conflict (group_id) do update set customer_id = excluded.customer_id, group_name = excluded.group_name", [cs.group_id, cs.group_name, cid, me.id]);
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
