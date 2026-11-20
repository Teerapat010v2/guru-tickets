/* นำเข้าแชท LINE OA ประจำวัน (งานตั้งเวลา 19:00 ของเซสชันบอท .60 อ่านหน้า chat.line.biz แล้วส่ง JSON มา)
   ใช้: sudo -n -u guru bash -c 'cd /opt/guru-service/backend && node --env-file=.env ../tools/import-oa-daily.mjs /tmp/oa-YYYY-MM-DD.json [--dry]'
   JSON: { "date":"YYYY-MM-DD", "chats":[ { "name":"ชื่อลูกค้าใน LINE", "room":"https://chat.line.biz/U…/chat/U…|C…|R…",
            "group":"ชื่อกลุ่ม"|null, "company":"ชื่อบริษัทที่รู้"|null, "subject":"สรุปงานสั้น ๆ"|null, "category":"printer|network|account|install|repair|cctv|other"|null,
            "done":true|false, "doneBy":"ชื่อช่าง"|null,
            "messages":[ { "time":"HH:MM", "from":"customer"|"team", "text":"…" } ] } ] }
   แชทกลุ่ม: ส่งแยกหนึ่งรายการต่อคน (name = คนนั้น, room = ห้องกลุ่ม) ข้อความทีมที่ตอบคนนั้นใส่ในรายการของคนนั้น
   กติกา (ตามที่ผู้ใช้สั่ง): แชทมีแต่บทสนทนา ไม่มีบันทึกสรุป · เวลาจริง · ชื่องาน = สรุปงาน (ไม่ทับที่ทีมแก้เอง) · ส่งซ้ำได้ ไม่เกิดข้อความซ้อน/งานซ้ำ
   ต่อเข้างานเดิมก่อนเสมอ: งานเปิดของคน/ห้องเดียวกัน → งานที่ webhook เก็บไว้แล้ว (ข้อความลูกค้าตรงกัน) → งานวันเดียวกันที่เคยนำเข้า
   ตามเอกสาร "การเก็บงานจาก LINE เข้าระบบทริกเก็ต" (19/11/2026):
   · ตัดรหัสผ่าน / OTP / เลขรีโมทออกเป็น "[ตัดรหัสออก]" ก่อนเก็บทุกข้อความ (กันพลาดอีกชั้น นอกจากบอทตัดเอง)
   · งานที่ยังไม่จบ (done:false) ยังไม่นำเข้า — ยกเว้นค้างเกิน 3 วัน (นับจากข้อความแรก ส่ง "at" เวลาจริงมาด้วย) หรือเป็นงานที่มีในระบบแล้ว
   · ไม่มีชื่องาน (subject) = ตั้งว่า "รอสรุปชื่องาน" ไม่คัดลอกข้อความแชทมาเป็นชื่อ */
import { readFileSync } from 'node:fs';
import { createHash, randomBytes } from 'node:crypto';
const file = process.argv[2], DRY = process.argv.includes('--dry');
if (!file) { console.log('ระบุไฟล์ JSON'); process.exit(1); }
const data = JSON.parse(readFileSync(file, 'utf8'));
const { pool, inTx, audit } = await import('/opt/guru-service/backend/src/database/pool.ts');
const { __test: T } = await import('/opt/guru-service/backend/src/modules/line/bot.routes.ts');
const { savePhotos } = await import('/opt/guru-service/backend/src/modules/photo/photo.service.ts');
const { redact, asksSecret } = await import('/opt/guru-service/tools/line-redact.mjs');
const STALE_DAYS = 3;
const q = async (s, p = []) => (await pool.query(s, p)).rows;
const BOT = 'ubot-line', TEAM = 'uline-team', DAY = String(data.date ?? '').slice(0, 10);
if (!/^\d{4}-\d{2}-\d{2}$/.test(DAY)) { console.log('date ต้องเป็น YYYY-MM-DD'); process.exit(1); }
const CATS = ['printer', 'network', 'account', 'install', 'repair', 'cctv', 'other'];
const norm = t => String(t ?? '').trim().replace(/^\[(รูปภาพ|รูป)\]$/, '[ส่งรูปภาพ]').replace(/^\[วิดีโอ\]$/, '[ส่งวิดีโอ]').replace(/^\[ไฟล์\]$/, '[ส่งไฟล์]').replace(/^\[สติกเกอร์\]$/, '[ส่งสติกเกอร์]');
const roomOf = u => (/\/chat\/([UCR][0-9a-f]{32})(?![0-9a-zA-Z])/.exec(String(u ?? '')) ?? [])[1] ?? null;
const OPEN = "t.status not in ('resolved','closed') and to_jsonb(t)->>'deleted_at' is null";
const LIVE = "to_jsonb(t)->>'deleted_at' is null";
const report = [], held = [];

for (const c of data.chats ?? []) {
  const room = roomOf(c.room), name = String(c.name ?? '').trim().slice(0, 80);
  // ข้อความ: "at" (ISO เวลาจริงจากไฟล์ที่บอทเก็บ) หรือ "time" HH:MM (อ่านจากหน้า OA) · "photo" = data:image/jpeg;base64 · "name" ของทีม = ชื่อคนตอบ
  const msgs = (c.messages ?? []).map(m => {
    const at = m.at && !isNaN(new Date(m.at)) ? new Date(m.at) : /^\d{2}:\d{2}/.test(String(m.time ?? '')) ? new Date(`${DAY}T${String(m.time).slice(0, 5)}:00+07:00`) : null;
    return { at, time: at ? at.toLocaleTimeString('en-GB', { timeZone: 'Asia/Bangkok', hour: '2-digit', minute: '2-digit' }) : '', by: m.from === 'team' ? TEAM : BOT,
      text: norm(m.text).slice(0, 4000), photo: /^data:image\/jpeg;base64,/.test(String(m.photo ?? '')) ? m.photo : null, author: m.from === 'team' ? String(m.name ?? '').trim().slice(0, 60) || null : null };
  }).filter(m => m.text && m.at).sort((a, b) => a.at - b.at);
  // ตัดรหัสออก: ข้อความที่ตอบต่อจากการขอรหัส/ไอดี (ข้อความก่อนหน้า) ถือว่าเป็นรหัสได้
  let cut = 0;
  for (let i = 0, ask = false; i < msgs.length; i++) { const t = msgs[i].text, r = redact(t, ask); if (r !== t) { msgs[i].text = r; cut++; } ask = asksSecret(t); }
  // รหัส LINE จริงจากไฟล์ของบอท (lineUserId/groupId) ใช้ก่อน · ไม่มีจึงใช้รหัสห้องหน้า OA
  const realUid = /^U[0-9a-f]{32}$/.test(String(c.lineUserId ?? '')) ? c.lineUserId : null, realGid = /^[CR][0-9a-f]{32}$/.test(String(c.groupId ?? '')) ? c.groupId : null;
  if ((!room && !realUid) || !name || !msgs.length) { report.push(`ข้าม ${name || '?'}: ไม่มีรหัสห้อง/ชื่อ/ข้อความที่มีเวลา`); continue; }
  const isGroup = !!realGid || !!c.group || (room ?? '').startsWith('C') || (room ?? '').startsWith('R');
  // แชทเดี่ยว = รหัสห้อง OA · กลุ่ม = รหัสคงที่ต่อ (ห้อง + ชื่อคน) เพราะหน้า OA ไม่ให้ userId จริงของสมาชิกกลุ่ม
  const uid = realUid ?? (isGroup ? 'U' + createHash('md5').update(`${room}|${name}`).digest('hex') : room), gid = realGid ?? (isGroup ? room : null);
  const part = Number(c.part ?? 0) || 0;   // งานที่ 2, 3 ของคนเดิมในวันเดียวกัน (ทักเรื่องใหม่หลังเงียบไปนาน)
  const custTexts = msgs.filter(m => m.by === BOT && m.text.length >= 4 && !m.text.startsWith('[')).map(m => m.text);
  const dayStart = `${DAY}T00:00:00+07:00`;
  const pick = 'select lc.id, lc.ticket_id, lc.subject as lsubj, lc.category as lcat from line_cases lc join tickets t on t.id = lc.ticket_id';
  const firstAt = msgs[0].at;
  // ระบุเลขงานมาตรง ๆ (ใช้ตอนเติม/แก้งานย้อนหลัง): ใช้งานนั้นเลย
  const forced = /^T-\d+$/.test(String(c.ticketId ?? '')) ? (await q(`select lc.id, lc.ticket_id, lc.subject as lsubj, lc.category as lcat from line_cases lc join tickets t on t.id = lc.ticket_id where lc.ticket_id = $1 and ${LIVE} order by lc.created_at limit 1`, [c.ticketId]))[0] : null;
  if (c.ticketId && !forced) { report.push(`ข้าม ${name}: ไม่พบงาน ${c.ticketId}`); continue; }
  let target = forced ? forced : part > 0
    // งานถัดไปของวัน: ต่อเฉพาะงานที่เคยนำเข้าให้ช่วงเวลานี้แล้ว (รันซ้ำได้) ไม่งั้นเปิดใหม่
    ? (await q(`${pick} where ${LIVE} and lc.line_user_id = $1 and coalesce(lc.group_id,'') = coalesce($2,'') and lc.created_at between $3::timestamptz - interval '1 minute' and $3::timestamptz + interval '1 minute' limit 1`, [uid, gid, firstAt]))[0]
    : (await q(`${pick} where lc.line_user_id = $1 and coalesce(lc.group_id,'') = coalesce($2,'') and ${OPEN} order by lc.created_at desc limit 1`, [uid, gid]))[0];
  // งานที่ webhook เก็บไว้แล้ว (รหัส LINE จริงไม่ตรงกับหน้า OA): ชื่อเดียวกัน และมีข้อความลูกค้าตรงกัน ภายใน 2 วัน
  if (!target && !forced && part === 0 && custTexts.length) target = (await q(`${pick} where ${LIVE} and lc.display_name = $3 and lc.created_at > $2::timestamptz - interval '2 days'
      and exists (select 1 from comments m where m.ticket_id = t.id and m.by_user = '${BOT}' and m.text = any($1)) order by (${OPEN.replace(/t\./g, 't.')}) desc, lc.created_at desc limit 1`, [custTexts, dayStart, name]))[0];
  // นำเข้าซ้ำวันเดียวกัน (แม้งานปิดแล้ว) = งานเดิม
  if (!target && part === 0) target = (await q(`${pick} where ${LIVE} and lc.line_user_id = $1 and coalesce(lc.group_id,'') = coalesce($2,'') and lc.created_at >= $3::timestamptz order by lc.created_at asc limit 1`, [uid, gid, dayStart]))[0];
  // งานยังไม่จบ: เก็บรอรอบถัดไป (ไม่นำเข้า) — ยกเว้นงานที่มีในระบบแล้ว หรือค้างเกิน 3 วัน (นำเข้าเป็นงานค้าง กันงานหาย)
  const ageD = (Date.now() - firstAt.getTime()) / 864e5, stale = !c.done && ageD >= STALE_DAYS;
  if (!c.done && !target && !stale) { held.push(`${name}${c.group ? ` (กลุ่ม ${c.group})` : ''} · ${c.subject ?? 'ยังไม่มีชื่องาน'}${c.reason ? ` · ${String(c.reason).slice(0, 80)}` : ''}`); continue; }
  if (DRY) { report.push(`${name}${c.group ? ` (กลุ่ม ${c.group})` : ''}${part ? ` งานที่ ${part + 1}` : ''}: ${target ? 'ต่อเข้า ' + target.ticket_id : 'เปิดงานใหม่'} · ${msgs.length} ข้อความ (ทีม ${msgs.filter(m => m.by === TEAM).length}, รูป ${msgs.filter(m => m.photo).length}) · ${c.done ? 'เสร็จ' : 'ค้าง'} · ${c.mode === 'onsite' ? 'ไปหน้างาน' : 'รีโมท'} · ${c.subject ?? '-'}`); continue; }
  let created = false;
  if (!target) {
    const cust = (c.company ? await T.matchCompany(c.company) : null) ?? (c.group ? await T.matchCompany(c.group) : null) ?? (await T.matchCompany(name));
    const first = msgs.find(m => m.by === BOT) ?? msgs[0], id = 'LC-' + randomBytes(5).toString('hex');
    const subj = String(redact(c.subject || '') || `รอสรุปชื่องาน (${name})`).slice(0, 140);   // ห้ามคัดลอกข้อความแชทมาเป็นชื่องาน
    const r = await T.intake({ id, src: 'oa-import', line_user_id: uid, display_name: name, company_text: c.company ?? null, subject: subj, detail: first.text,
      group_id: gid, group_name: c.group ?? null, category: CATS.includes(c.category) ? c.category : 'other', priority: 'medium', ai_note: null, by_bot: false, solution: null, photos: [] }, cust);
    if (!r?.ticketId) { report.push(`ผิดพลาด ${name}: เปิดงานไม่ได้`); continue; }
    await q(`update line_cases set created_at = $2, detail = null, ai = '{"pending":true}'::jsonb where id = $1`, [id, firstAt]);   // กันเอไอเบื้องหลังทำงานก่อนนำเข้าเสร็จ
    await q('delete from comments where ticket_id = $1', [r.ticketId]);
    await q('update ticket_history set at = $2 where ticket_id = $1', [r.ticketId, firstAt]);
    target = { id, ticket_id: r.ticketId, lsubj: subj, lcat: CATS.includes(c.category) ? c.category : 'other' }; created = true;
  }
  const tid = target.ticket_id;
  // แทนแชทเดิมทั้งหมดด้วยบทสนทนาจากหน้า OA (ใช้เมื่อแชทเดิมมีแต่ข้อความลูกค้าที่เวลา/การตัดบรรทัดไม่ตรง)
  if (c.replaceChat === true && forced) await q("delete from comments where ticket_id = $1 and vis = 'public'", [tid]);
  // ใส่ข้อความตามเวลาจริง ข้ามที่มีอยู่แล้วฝั่งเดียวกัน (webhook เก็บข้อความลูกค้าไว้แล้ว ส่วนใหญ่จะเพิ่มแค่ข้อความทีม)
  const have = new Map();
  for (const r of await q("select by_user, text from comments where ticket_id = $1 and vis = 'public'", [tid])) { const k = `${r.by_user}|${r.text}`; have.set(k, (have.get(k) ?? 0) + 1); }
  const seq = {}; let added = 0, pics = 0;
  for (const m of msgs) {
    const k = `${m.by}|${m.text}`;
    if ((have.get(k) ?? 0) > 0) { have.set(k, have.get(k) - 1); continue; }
    const sk = m.at.getTime(); seq[sk] = (seq[sk] ?? 0) + 1;   // ข้อความเวลาเดียวกันเรียงตามลำดับ
    const at = new Date(sk + (m.at.getSeconds() ? seq[sk] - 1 : seq[sk]) * 1000);
    const { rows: [cm] } = await pool.query("insert into comments (ticket_id, by_user, vis, text, at, author) values ($1,$2,'public',$3,$4,$5) returning id", [tid, m.by, m.text, at, m.author]);
    if (m.photo) { await savePhotos(pool, tid, `c${cm.id}`, [m.photo]); pics++; }
    added++;
    if (m.by === BOT) await q("update line_cases set detail = left(coalesce(detail,'') || E'\\n' || $2, 4000) where id = $1", [target.id, m.text]);
  }
  await q('insert into line_chat_links (line_id, url, updated_by) values ($1,$2,$3) on conflict (line_id) do update set url = excluded.url', [gid ?? uid, String(c.room).slice(0, 300), BOT]);
  const t = (await q('select subject, status, category from tickets where id = $1', [tid]))[0];
  // ชื่องาน = สรุปงานจากการอ่านแชท ตั้งเฉพาะเมื่อยังเป็นค่าที่ระบบตั้ง (ทีมแก้เองแล้วไม่ทับ) · ตั้งที่ tickets อย่างเดียว เอไอเบื้องหลังจะไม่ตั้งทับอีก
  if (c.subject && (created || t.subject === target.lsubj)) await q('update tickets set subject = $2 where id = $1', [tid, redact(String(c.subject)).slice(0, 120)]);
  if (CATS.includes(c.category) && (created || t.category === target.lcat)) await q('update tickets set category = $2 where id = $1', [tid, c.category]);
  if (created) await q("update line_cases set ai = null where id = $1 and ai = '{\"pending\":true}'::jsonb", [target.id]);
  // รีโมท = "ทิกเก็ต" · ต้องไปหน้างาน = "แจ้งเหตุ" (ไม่ทับถ้าทีมเคยเปลี่ยนรูปแบบงานเอง)
  let onsite = false;
  if (c.mode === 'onsite' && !(await q('select 1 from audit_log where action = $1 limit 1', [`รูปแบบงาน ${tid}`])).length)
    onsite = (await pool.query("update tickets set work_mode = 'onsite', version = version + 1 where id = $1 and coalesce(work_mode,'remote') = 'remote' returning id", [tid])).rowCount > 0;
  const team = msgs.filter(m => m.by === TEAM), lastAt = msgs.at(-1).at;
  let st = t.status;
  if (c.done && !['resolved', 'closed'].includes(st)) {   // ปิดงานด้วยประวัติเท่านั้น ไม่ใส่บันทึกในแชท
    await q("update tickets set status = 'closed', version = version + 1 where id = $1", [tid]);
    await q('insert into ticket_history (ticket_id, from_status, to_status, by_user, reason, at) values ($1,$2,$3,$4,$5,$6)', [tid, st, 'closed', BOT, `งานเสร็จแล้วตามแชท LINE OA ${DAY}${c.doneBy ? ` · ทำโดย ${String(c.doneBy).slice(0, 60)}` : ''}`, lastAt]);
    st = 'closed';
  } else if (!c.done && team.length && ['new', 'assigned'].includes(st)) {
    await q("update tickets set status = 'in_progress', version = version + 1 where id = $1", [tid]);
    await q('insert into ticket_history (ticket_id, from_status, to_status, by_user, reason, at) values ($1,$2,$3,$4,$5,$6)', [tid, st, 'in_progress', BOT, `ทีมงานตอบลูกค้าใน LINE แล้ว (จากแชท LINE OA ${DAY})`, team[0].at]);
    st = 'in_progress';
  }
  const f = (await q("select t.id, t.subject, coalesce(t.work_mode, 'remote') as mode, x.name from tickets t join customers x on x.id = t.customer_id where t.id = $1", [tid]))[0];
  // สรุปตามเอกสารข้อ 10: เลขงาน · ลูกค้า (ชื่อ LINE) · บริษัท · ชื่องาน · ทิกเก็ต/แจ้งเหตุ · จบ/ค้าง · ข้อความลูกค้า/ทีม
  report.push(`| ${f.id} | ${name}${c.group ? ` (กลุ่ม ${c.group})` : ''} | ${f.name} | ${f.subject} | ${f.mode === 'onsite' ? 'แจ้งเหตุ' : 'ทิกเก็ต'} | ${['resolved', 'closed'].includes(st) ? 'จบ' : stale ? 'ค้างเกิน 3 วัน' : 'ค้าง'} | ${msgs.filter(m => m.by === BOT).length}/${team.length} | ${created ? 'ใหม่' : 'ต่อเข้างานเดิม'} +${added}${pics ? ` รูป ${pics}` : ''}${cut ? ` · ตัดรหัส ${cut}` : ''}${onsite ? ' · ย้ายเป็นแจ้งเหตุ' : ''} |`);
}
if (!DRY) await inTx(async cx => audit(cx, { id: BOT, name: 'LINE Bot', role: 'admin' }, `นำเข้าแชท LINE OA ประจำวัน ${DAY}`, `${(data.chats ?? []).length} รายการ`));
const H = '| เลขงาน | ลูกค้า (LINE) | บริษัท | ชื่องาน | ประเภท | สถานะ | ข้อความ ลูกค้า/ทีม | หมายเหตุ |\n|---|---|---|---|---|---|---|---|';
const rows = report.filter(r => r.startsWith('| ')), other = report.filter(r => !r.startsWith('| '));
console.log([`นำเข้าแชท LINE OA วันที่ ${DAY} · อ่าน ${(data.chats ?? []).length} รายการ · นำเข้า ${rows.length} งาน · เก็บรอ ${held.length} งาน`,
  rows.length ? H + '\n' + rows.join('\n') : '', held.length ? 'งานที่ยังค้าง เก็บรอรอบถัดไป:\n' + held.map(x => '- ' + x).join('\n') : '', other.length ? other.join('\n') : ''].filter(Boolean).join('\n\n'));
await pool.end(); process.exit(0);
