/* นำเข้าแชท LINE OA (ส่งออกจาก Claude ใน Edge เป็น JSON) เข้าระบบทิกเก็ต — ใช้ซ้ำได้ทุกวัน
   ใช้: sudo -n -u guru bash -c 'cd /opt/guru-service/backend && node --env-file=.env ../tools/import-oa.mjs /path/chats.json [--dry]'
   รูปแบบ JSON: { "date":"2026-11-17", "chats":[ { "name":"…", "group":null|"…", "company":"…"|null, "room":"https://chat.line.biz/U…/chat/U…|C…",
                  "done":true|false, "summary":"…", "messages":[ { "time":"HH:MM", "from":"customer"|"team", "text":"…" } ] } ] }
   กติกา: ข้อความลูกค้า = แชทฝั่งซ้าย (ubot-line) · ข้อความทีมงาน = ฝั่งขวา (uline-team) · ข้ามข้อความที่มีอยู่แล้ว (ไม่ซ้ำกับที่ระบบเก็บจาก webhook)
   ต่อเข้างานเดิมที่ยังไม่เสร็จ (ลิงก์ห้องแชทเดียวกัน / ห้องที่เคยนำเข้า / ข้อความลูกค้าตรงกับงานที่มีอยู่) ไม่งั้นเปิดงานใหม่
   จบแล้ว = ปิดงาน · ทีมตอบแล้ว = กำลังทำ · เอไอตั้งหัวข้อ/หมวด/ความเร่งด่วน (ไม่ทับที่ทีมแก้เอง) */
import { readFileSync } from 'node:fs';
const file = process.argv[2], DRY = process.argv.includes('--dry');
if (!file) { console.log('ระบุไฟล์ JSON'); process.exit(1); }
const data = JSON.parse(readFileSync(file, 'utf8'));
const { pool, inTx, audit } = await import('/opt/guru-service/backend/src/database/pool.ts');
const { __test: T } = await import('/opt/guru-service/backend/src/modules/line/bot.routes.ts');
const { randomBytes } = await import('node:crypto');
const q = async (s, p = []) => (await pool.query(s, p)).rows;

const BOT = 'ubot-line', TEAM = 'uline-team', DAY = String(data.date ?? '').slice(0, 10);
if (!/^\d{4}-\d{2}-\d{2}$/.test(DAY)) { console.log('date ต้องเป็น YYYY-MM-DD'); process.exit(1); }
const norm = t => String(t ?? '').trim().replace(/^\[(รูปภาพ|รูป)\]$/, '[ส่งรูปภาพ]').replace(/^\[วิดีโอ\]$/, '[ส่งวิดีโอ]').replace(/^\[ไฟล์\]$/, '[ส่งไฟล์]').replace(/^\[สติกเกอร์\]$/, '[ส่งสติกเกอร์]');
const roomOf = u => (/\/chat\/([UCR][0-9a-f]{32})(?![0-9a-zA-Z])/.exec(String(u ?? '')) ?? [])[1] ?? null;   // รหัสห้องต้องยาวพอดี 32 ตัว ไม่ตัดทิ้ง
const OPEN = "t.status not in ('resolved','closed') and to_jsonb(t)->>'deleted_at' is null";
const report = [];

for (const c of data.chats ?? []) {
  const room = roomOf(c.room), msgs = (c.messages ?? []).map(m => ({ time: String(m.time ?? '').slice(0, 5), from: m.from === 'team' ? 'team' : 'customer', who: m.by, text: norm(m.text) })).filter(m => m.text);
  if (!room || !msgs.length) { report.push(`ข้าม ${c.name}: ไม่มีลิงก์ห้องหรือข้อความ`); continue; }
  const url = `https://chat.line.biz/${(/chat\.line\.biz\/(U[0-9a-f]{32})/.exec(c.room) ?? [])[1]}/chat/${room}`;
  // หางานเดิมที่ยังไม่เสร็จ
  let target = (await q(`select lc.id, lc.ticket_id, coalesce(lc.group_id, lc.line_user_id) as lid from line_chat_links k join line_cases lc on lc.line_user_id = k.line_id or lc.group_id = k.line_id
    join tickets t on t.id = lc.ticket_id where k.url = $1 and ${OPEN} order by lc.created_at desc limit 1`, [url]))[0]
    ?? (await q(`select lc.id, lc.ticket_id, coalesce(lc.group_id, lc.line_user_id) as lid from line_cases lc join tickets t on t.id = lc.ticket_id where (lc.line_user_id = $1 or lc.group_id = $1) and ${OPEN} order by lc.created_at desc limit 1`, [room]))[0];
  // นำเข้าซ้ำ: ห้องเดิมที่มีข้อความชุดนี้อยู่แล้ว (แม้ปิดงานไปแล้ว) = งานเดิม ไม่เปิดซ้ำ
  const allTexts = msgs.map(m => m.text).filter(t => t.length >= 2 && !t.startsWith('['));
  if (!target && allTexts.length) target = (await q(`select lc.id, lc.ticket_id, coalesce(lc.group_id, lc.line_user_id) as lid from line_cases lc join tickets t on t.id = lc.ticket_id
    left join line_chat_links k on k.line_id = coalesce(lc.group_id, lc.line_user_id)
    where (k.url = $3 or lc.line_user_id = $2 or lc.group_id = $2) and to_jsonb(t)->>'deleted_at' is null
      and exists (select 1 from comments m where m.ticket_id = t.id and m.text = any($1)) order by lc.created_at desc limit 1`, [allTexts, room, url]))[0];
  if (!target) {
    const texts = msgs.filter(m => m.from === 'customer' && m.text.length >= 6 && !m.text.startsWith('[')).map(m => m.text);
    if (texts.length) target = (await q(`select lc.id, lc.ticket_id, coalesce(lc.group_id, lc.line_user_id) as lid from line_cases lc join tickets t on t.id = lc.ticket_id
      where ${OPEN} and lc.created_at > now() - interval '7 days' and exists (select 1 from comments m where m.ticket_id = t.id and m.by_user = $2 and m.text = any($1)) order by lc.created_at desc limit 1`, [texts, BOT]))[0];
  }
  const firstAt = `${DAY}T${msgs[0].time || '09:00'}:00+07:00`;
  if (DRY) { report.push(`${c.name}: ${target ? 'ต่อเข้า ' + target.ticket_id : 'เปิดงานใหม่'} · ${msgs.length} ข้อความ · ${c.done ? 'ปิด' : 'ค้าง'}`); continue; }
  let created = false;
  if (!target) {
    const cust = (c.group ? await T.matchCompany(c.group) : null) ?? (await T.matchCompany(c.company)) ?? (await T.matchCompany(c.name));
    const first = msgs.find(m => m.from === 'customer') ?? msgs[0], id = 'LC-' + randomBytes(5).toString('hex');
    const r = await T.intake({ id, src: 'oa-import', line_user_id: room, display_name: c.name ?? null, company_text: c.company ?? null, subject: String(first.text).startsWith('[') ? (c.name ?? 'ข้อความจาก LINE') : String(first.text).slice(0, 140),
      detail: first.text, group_id: c.group ? room : null, group_name: c.group ?? null, category: 'other', priority: 'medium', ai_note: null, by_bot: false, solution: null, photos: [] }, cust);
    if (!r?.ticketId) { report.push(`ผิดพลาด ${c.name}: เปิดงานไม่ได้`); continue; }
    await q(`update line_cases set created_at = $2, detail = null, ai = '{"pending":true}'::jsonb where id = $1`, [id, firstAt]);   // กันงานเบื้องหลังวิเคราะห์/ปิดก่อนนำเข้าเสร็จ
    await q('delete from comments where ticket_id = $1', [r.ticketId]);   // ข้อความแรกจะใส่ใหม่ตามเวลาจริงด้านล่าง
    await q('update ticket_history set at = $2 where ticket_id = $1', [r.ticketId, firstAt]);
    target = { id, ticket_id: r.ticketId, lid: room }; created = true;
  }
  // ใส่ข้อความตามเวลา (ข้ามที่มีอยู่แล้วฝั่งเดียวกัน)
  const have = new Map();   // นับข้อความที่มีอยู่แล้วต่อ (ฝั่ง|ข้อความ) — รูปหลายรูปนับตามจำนวน นำเข้าซ้ำไม่เพิ่ม
  for (const r of await q("select by_user, text from comments where ticket_id = $1 and vis = 'public'", [target.ticket_id])) { const k = `${r.by_user}|${r.text}`; have.set(k, (have.get(k) ?? 0) + 1); }
  const seq = {}; let added = 0, team = 0;
  for (const m of msgs) {
    const by = m.from === 'team' ? TEAM : BOT, key = `${by}|${m.text}`;
    if ((have.get(key) ?? 0) > 0) { have.set(key, have.get(key) - 1); continue; }
    const hm = m.time || '09:00'; seq[hm] = (seq[hm] ?? 0) + 1;
    const at = new Date(new Date(`${DAY}T${hm}:00+07:00`).getTime() + seq[hm] * 1000);
    await q("insert into comments (ticket_id, by_user, vis, text, at, author) values ($1,$2,'public',$3,$4,$5)", [target.ticket_id, by, m.text, at, m.from === 'team' ? String(m.who ?? '').trim().slice(0, 60) || null : null]);   // ชื่อคนตอบตามที่เห็นใน LINE OA
    added++; if (m.from === 'team' && !/^\[ตอบอัตโนมัติ/.test(m.text)) team++;
    if (by === BOT) await q("update line_cases set detail = left(coalesce(detail,'') || E'\\n' || $2, 4000) where id = $1", [target.id, m.text]);
  }
  await q('insert into line_chat_links (line_id, url, updated_by) values ($1,$2,$3) on conflict (line_id) do update set url = excluded.url', [target.lid, url, BOT]);
  // เอไอวิเคราะห์จากบทสนทนาเต็ม (ไม่ให้เอไอปิดงานเอง — ใช้สถานะจากการอ่านแชท)
  const lc = (await q('select subject, category from line_cases where id = $1', [target.id]))[0];
  const t = (await q('select subject, status, category from tickets where id = $1', [target.ticket_id]))[0];
  const a = await T.aiAnalyze(await T.transcriptOf({ ticket_id: target.ticket_id }));
  if (a) {
    await q('update line_cases set ai = $2, ai_at = now(), ai_note = $3 where id = $1', [target.id, JSON.stringify({ ...a, state: c.done ? 'resolved' : 'open' }), a.summary || null]);
    if (a.title && t.subject === lc.subject) { await q('update tickets set subject = $2 where id = $1', [target.ticket_id, a.title]); await q('update line_cases set subject = $2 where id = $1', [target.id, a.title]); }
    if (a.category && t.category === lc.category) { await q('update tickets set category = $2 where id = $1', [target.ticket_id, a.category]); await q('update line_cases set category = $2 where id = $1', [target.id, a.category]); }
    if (a.priority && created) { await q('update tickets set priority = $2 where id = $1', [target.ticket_id, a.priority]); await q('update line_cases set priority = $2 where id = $1', [target.id, a.priority]); }
  } else await q("update line_cases set ai = null where id = $1 and ai = '{\"pending\":true}'::jsonb", [target.id]);
  if (c.done) await T.autoClose(target.ticket_id, `${String(c.summary ?? 'ลูกค้าได้รับความช่วยเหลือแล้ว').replace(/^จบ\s*[:：]?\s*/, '')} (จากแชท LINE OA)`);
  else if (team && ['new', 'assigned'].includes(t.status)) {
    await q("update tickets set status = 'in_progress', version = version + 1 where id = $1", [target.ticket_id]);
    await q("insert into ticket_history (ticket_id, from_status, to_status, by_user, reason) values ($1,$2,'in_progress',$3,'ทีมงานตอบลูกค้าใน LINE แล้ว (จากแชท LINE OA) · ยังไม่ระบุช่างผู้รับงาน')", [target.ticket_id, t.status, BOT]);
  }
  const f = (await q('select t.id, t.status, t.subject, x.name from tickets t join customers x on x.id = t.customer_id where t.id = $1', [target.ticket_id]))[0];
  report.push(`${f.id} | ${created ? 'ใหม่' : 'ต่อเข้างานเดิม'} | ${c.name} | ${f.name} | ${f.status} | ${f.subject} | +${added} ข้อความ`);
}
if (!DRY) await inTx(async cx => audit(cx, { id: BOT, name: 'LINE Bot', role: 'admin' }, `นำเข้าแชท LINE OA วันที่ ${DAY}`, `${(data.chats ?? []).length} ห้อง`));
console.log(report.join('\n'));
await pool.end(); process.exit(0);
