/* ชุดทดสอบระบบงาน LINE (รันด้วยบัญชี guru: node --env-file=.env /tmp/lt/test.mjs) · ข้อมูลทดสอบขึ้นต้น Utst / Ctst แล้วลบทิ้ง */
process.env.LINE_CHANNEL_SECRET = 'test-secret-1234567890'; process.env.LINE_BOT_URL = 'http://127.0.0.1:9/none';   // เฉพาะโปรเซสทดสอบ
delete process.env.LINE_CHANNEL_TOKEN;   // ไม่ส่งข้อความจริงเข้า LINE ระหว่างทดสอบ (ปุ่ม/คำตอบ = ส่งไม่ได้ แต่ระบบยังทำงานครบ)
process.env.TEAM_LINE_GROUP_ID = 'C' + 'a'.repeat(32);   // กลุ่มทีมสมมติ
process.env.LINE_TICKET_START = '2026-01-01';             // ทดสอบการส่งปุ่มได้ทุกวัน (เครื่องจริงเริ่ม 1 ธ.ค. 2026)
process.env.LINE_AI_HOLD = '0';                           // โปรเซสทดสอบเท่านั้น (เครื่องจริงพักเอไอตามคำสั่งเจ้าของ 30 พ.ย.)
const { __test: T, botRoutes } = await import('/opt/guru-service/backend/src/modules/line/bot.routes.ts');
const { Readable } = await import('node:stream'); const { createHmac } = await import('node:crypto');
const { pool } = await import('/opt/guru-service/backend/src/database/pool.ts');
import { readFileSync } from 'node:fs';
const TOKEN = process.env.BOT_API_TOKEN;
let pass = 0, fail = 0; const fails = [];
const ok = (cond, name, extra = '') => { if (cond) { pass++; console.log('  ✓', name); } else { fail++; fails.push(name); console.log('  ✗', name, extra); } };
const q = async (sql, p = []) => (await pool.query(sql, p)).rows;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ev = (uid, text, extra = {}) => ({ type: 'message', timestamp: Date.now(), source: { type: extra.gid ? 'group' : 'user', userId: uid, ...(extra.gid ? { groupId: extra.gid } : {}) }, message: { type: extra.mtype ?? 'text', text } });
const bot = (body, path = '/api/bot/cases') => fetch('http://127.0.0.1:4000' + path, { method: 'POST', headers: { authorization: `Bearer ${TOKEN}`, 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(async r => ({ status: r.status, body: await r.json() }));
const casesOf = uid => q(`select lc.*, t.subject as tsubj, t.status as tstatus, t.customer_id as tcust from line_cases lc left join tickets t on t.id = lc.ticket_id where lc.line_user_id = $1 order by lc.created_at`, [uid]);
const comments = tid => q('select text, vis from comments where ticket_id = $1 order by id', [tid]).then(r => r.map(x => x.text));
/* ลูกค้ากดปุ่มใน LINE (postback) — กฎ 29 พ.ย. 2026: Ticket เปิดเมื่อกดปุ่ม "เปิด Ticket" เท่านั้น */
const pbEv = (uid, data, extra = {}) => ({ type: 'postback', replyToken: 'test-token', timestamp: Date.now(), source: { type: extra.gid ? 'group' : 'user', userId: uid, ...(extra.gid ? { groupId: extra.gid } : {}) }, postback: { data } });
const press = (uid, extra = {}, data = 'gt=open') => T.withLock(T.convKey(uid, extra.gid ?? null), () => T.captureEvent(pbEv(uid, data, extra)));
async function cleanup() {
  const tids = (await q("select ticket_id from line_cases where line_user_id like 'Utst%' and ticket_id is not null")).map(r => r.ticket_id);
  await q("delete from line_cases where line_user_id like 'Utst%'");
  await q("delete from line_contacts where line_user_id like 'Utst%'"); await q("delete from line_groups where group_id like 'Ctst%'"); await q("delete from line_chat_links where line_id like 'Utst%' or line_id like 'Ctst%'");
  if (tids.length) for (const t of ['comments', 'ticket_history', 'notifications', 'ticket_techs']) await q(`delete from ${t} where ticket_id = any($1)`, [tids]);
  if (tids.length) await q('delete from tickets where id = any($1)', [tids]);
  return tids.length;
}
const seagull = (await q("select id from customers where name like '%ซีกัลล์%'"))[0].id, bb = (await q("select id from customers where name like '%บีบี%'"))[0].id, gcf = (await q("select id from customers where eng_name like 'GCF%'"))[0].id, ntp = (await q("select id from customers where eng_name like 'NTP%'"))[0].id;
await cleanup();
const settings0 = (await q('select enabled, mode from bot_settings'))[0];
/* โหมดเอไอที่จะคืนตอนจบ: TEST_RESTORE_MODE=collect|greet|normal|full (ใช้เมื่อรอบก่อนพังกลางทางแล้วโหมดค้าง) · ไม่ตั้ง = คืนค่าตอนเริ่ม */
if (['collect', 'greet', 'normal', 'full'].includes(process.env.TEST_RESTORE_MODE ?? '')) settings0.mode = process.env.TEST_RESTORE_MODE;
const CAPTURE = process.env.LINE_CAPTURE !== '0';   // .20 ปิดการเก็บข้อความจาก webhook (webhook ชี้ไป VPS) = ข้ามข้อทดสอบ webhook
try {

console.log('\n[1] เดาบริษัท (matchCompany)');
const woothi = (await q("select id from customers where eng_name like 'Woothi%'"))[0].id;
ok(await T.matchCompany('Mon.crppk - Woothi') === woothi, 'คำเด่นของชื่ออังกฤษในชื่อ LINE (Woothi)');
ok(await T.matchCompany('Nan - Thai Office') === null, 'คำทั่วไป (Thai, Office) = ไม่เดา');
for (const [txt, want, label] of [['Jellie - GCF', gcf, 'ตัวย่อในชื่อ LINE'], ['Nan - Veritas Law', null, 'ชื่ออังกฤษในชื่อ LINE (Veritas)'], ['IT Support - NTP Trinity', ntp, 'ชื่อกลุ่มมีตัวย่อ'], ['Segaull', seagull, 'พิมพ์ผิด Segaull'], ['บริษัท บีบี เคาน์เซล จำกัด', bb, 'ชื่อไทยเต็ม'], ['BB Counsel', bb, 'ชื่ออังกฤษ'], ['Somchai', null, 'ชื่อทั่วไป = ไม่เดา'], ['IT Support', null, 'คำทั่วไป IT Support = ไม่เดา'], ['ok', null, 'ข้อความสั้น = ไม่เดา']]) {
  const got = await T.matchCompany(txt);
  if (label.includes('Veritas')) ok(!!got && (await q('select name from customers where id=$1', [got]))[0].name.includes('เวอริทัส'), label, got); else ok(got === want, label, `got=${got}`);
}

console.log('\n[2] หัวข้องาน (goodSubject)');
ok(T.goodSubject('บอทส่งต่อให้ทีม', 'เน็ตหลุด\nช่วยด้วย') === 'เน็ตหลุด', 'หัวข้อทั่วไปของบอท → ใช้ข้อความลูกค้าบรรทัดแรก');
ok(T.goodSubject('admin_task', 'server ค้าง') === 'server ค้าง', 'admin_task → ข้อความลูกค้า');
ok(T.goodSubject('ปริ้นเตอร์เสีย', 'xx') === 'ปริ้นเตอร์เสีย', 'หัวข้อดีอยู่แล้ว = คงไว้');

console.log('\n[3] เก็บข้อความจาก LINE (captureEvent): ลูกค้าใหม่ ไม่รู้บริษัท');
await T.captureEvent(ev('Utst1', 'สวัสดีครับ'));
ok((await casesOf('Utst1')).length === 0, 'ทักทายล้วน ๆ ตอนไม่มีงานค้าง = ไม่เปิดงาน');
await T.captureEvent(ev('Utst1', 'คอมเปิดไม่ติดครับ'));
let c = await casesOf('Utst1');
ok(c.length === 1 && !c[0].ticket_id && c[0].status === 'chat', 'ข้อความปัญหา = เก็บเป็นบทสนทนา ยังไม่เปิด Ticket (รอกดปุ่ม)', JSON.stringify(c.map(x => [x.status, x.ticket_id])));
await press('Utst1');
c = await casesOf('Utst1');
ok(c.length === 1 && c[0].ticket_id, 'กดปุ่ม "เปิด Ticket" = เปิด Ticket จากบทสนทนาเดิม', JSON.stringify(c.map(x => x.ticket_id)));
ok((await q("select 1 from audit_log where action = $1", [`ลูกค้ากดเปิด Ticket ${c[0].ticket_id}`])).length === 1, 'บันทึกตรวจสอบว่าลูกค้ากดปุ่มเปิด');
await press('Utst1');
ok((await casesOf('Utst1')).length === 1 && (await casesOf('Utst1'))[0].ticket_id === c[0].ticket_id, 'กดปุ่มซ้ำ = Ticket เดิม ไม่เปิดซ้ำ');
const t1 = c[0]?.ticket_id;
ok(c[0]?.tcust === 'C-LINE-UNKNOWN', 'ไม่รู้บริษัท = บริษัทพัก "ยังไม่ระบุบริษัท"', c[0]?.tcust);
ok(c[0]?.src === 'webhook' && c[0]?.status === 'created', 'บันทึกเป็น webhook / created');
ok(JSON.stringify(await comments(t1)) === JSON.stringify(['คอมเปิดไม่ติดครับ']), 'แชทในงาน = ข้อความลูกค้าเท่านั้น (ไม่มี "แจ้งผ่าน LINE: -")', JSON.stringify(await comments(t1)));
const st = await q("select status, work_mode, assignee_id from tickets where id = $1", [t1]);
ok(st[0].status === 'new' && st[0].work_mode === 'remote' && !st[0].assignee_id, 'งานใหม่ · รีโมท · ยังไม่มีคนรับ');

console.log('\n[4] ข้อความต่อเนื่อง + ลูกค้าตอบชื่อบริษัท (พิมพ์ผิด)');
await T.captureEvent(ev('Utst1', 'Segaull'));
c = await casesOf('Utst1');
ok(c.length === 1, 'ข้อความถัดไป = งานเดิม ไม่เปิดใหม่');
ok(c[0].tcust === seagull, 'คำตอบ "Segaull" → ใส่บริษัทซีกัลล์ให้งาน', c[0].tcust);
ok(!(await q("select 1 from line_contacts where line_user_id='Utst1'")).length, 'บริษัทที่ลูกค้าบอก ไม่ถูกจำกับบัญชี (ต้องให้ทีมยืนยัน)');
await T.captureEvent(ev('Utst1', 'ขอบคุณครับ'));
await T.captureEvent(ev('Utst1', '', { mtype: 'image' }));
const cm = await comments(t1);
ok(cm.includes('Segaull') && cm.includes('ขอบคุณครับ') && cm.includes('[ส่งรูปภาพ]'), 'เก็บทุกข้อความเป็นหลักฐาน (รวม "ขอบคุณครับ" และรูป)', JSON.stringify(cm));
ok(cm.some(x => x.includes('ใส่บริษัทจากคำตอบของลูกค้า')), 'มีบันทึกภายในว่าใส่บริษัทจากคำตอบ');

console.log('\n[5] เก็บต่อจนกว่าปิดงาน (ไม่จำกัดเวลา) แล้วเปิดงานใหม่');
await q("update line_cases set created_at = now() - interval '5 hours' where line_user_id = 'Utst1'");
await T.captureEvent(ev('Utst1', 'ช่างมาถึงยังครับ'));
ok((await casesOf('Utst1')).length === 1 && (await comments(t1)).includes('ช่างมาถึงยังครับ'), '5 ชั่วโมงต่อมา งานยังไม่ปิด = ต่อเข้างานเดิม');
await q("update tickets set status = 'closed' where id = $1", [t1]);
await T.captureEvent(ev('Utst1', 'ขอบคุณครับ'));
ok((await casesOf('Utst1')).length === 1, 'หลังปิดงาน "ขอบคุณครับ" ล้วน ๆ = ไม่เปิดงานใหม่');
await T.captureEvent(ev('Utst1', 'ปริ้นเตอร์เสียอีกแล้ว'));
c = await casesOf('Utst1');
ok(c.length === 2 && !c[1].ticket_id, 'หลังปิดงาน ปัญหาใหม่ = บทสนทนาใหม่ (รอกดปุ่ม)');
await press('Utst1');
c = await casesOf('Utst1');
ok(c.length === 2 && c[1].ticket_id && c[1].ticket_id !== t1, 'กดปุ่ม = Ticket ใหม่');

console.log('\n[6] บัญชีที่ทีมยืนยันแล้ว / กลุ่ม LINE');
await q("insert into line_contacts (line_user_id, customer_id, display_name) values ('Utst2', $1, 'ลูกค้ารู้จัก')", [bb]);
await T.captureEvent(ev('Utst2', 'อีเมลส่งไม่ออก')); await press('Utst2');
c = await casesOf('Utst2'); ok(c[0]?.tcust === bb && c[0]?.display_name === 'ลูกค้ารู้จัก', 'บัญชีที่ผูกบริษัทไว้ = เข้าบริษัทนั้น + ใช้ชื่อที่จำไว้', `${c[0]?.tcust} ${c[0]?.display_name}`);
await q("insert into line_groups (group_id, group_name, customer_id) values ('Ctst1', 'กลุ่มทดสอบ GCF', $1)", [gcf]);
await T.captureEvent(ev('Utst3', 'แอร์เน็ตหลุด', { gid: 'Ctst1' })); await press('Utst3', { gid: 'Ctst1' });
await T.captureEvent(ev('Utst4', 'ของผมก็หลุด', { gid: 'Ctst1' }));
c = await casesOf('Utst3'); ok(c[0]?.tcust === gcf && c[0]?.group_id === 'Ctst1' && c[0]?.group_name === 'กลุ่มทดสอบ GCF', 'กลุ่มที่ผูกไว้ = บริษัทของกลุ่ม', `${c[0]?.tcust} ${c[0]?.group_name}`);
const gc = await q("select detail, ticket_id from line_cases where group_id = 'Ctst1'"); ok(gc.length === 1 && gc[0].ticket_id && gc[0].detail.includes('ของผมก็หลุด'), 'คนละคนในกลุ่มเดียวกัน = งานเดียวของกลุ่ม ต่อข้อความเข้างานเดิมจนกว่าจะเสร็จ', JSON.stringify(gc));

console.log('\n[7] API บอท: โหมด collect, ส่งเรื่อง, รวมกับที่ .20 เก็บแล้ว');
await q("update bot_settings set enabled = true, mode = 'collect'");
let r = await fetch('http://127.0.0.1:4000/api/bot/settings', { headers: { authorization: `Bearer ${TOKEN}` } }).then(x => x.json());
ok(r.mode === 'collect' && r.allowGreet === false && r.allowReply === false && r.allowSolve === false && r.askCompany === !r.hold, 'settings: collect = ห้ามตอบ/ห้ามแก้ · ถามบริษัทได้ (ยกเว้นพักเอไอ)', JSON.stringify(r));
ok(!r.hold || (r.enabled === false && r.allowGreet === false && r.allowReply === false), 'พักเอไอ (LINE_AI_HOLD ไม่ใช่ 0) = บอก AI บน VPS ว่าปิด ไม่ตอบลูกค้า', JSON.stringify(r));
ok((await fetch('http://127.0.0.1:4000/api/bot/settings', { headers: { authorization: 'Bearer wrong-token-xxxxxxxxxxxxxxxxxxxxxxxxxx' } })).status === 401, 'โทเคนผิด = 401');
await T.captureEvent(ev('Utst5', 'โปรแกรมบัญชีเปิดไม่ขึ้น')); await press('Utst5');
r = await bot({ lineUserId: 'Utst5', displayName: 'Tester - NTP', subject: 'บอทส่งต่อให้ทีม', detail: 'โปรแกรมบัญชีเปิดไม่ขึ้น', aiNote: 'รับทราบครับ', botSolved: true, solution: 'ลองรีสตาร์ท' });
c = await casesOf('Utst5');
ok(r.status === 200 && r.body.merged === true && c.length === 1, 'บอทส่งข้อความเดียวกับที่ .20 เก็บแล้ว = รวมงานเดิม ไม่ซ้ำ', JSON.stringify(r.body));
ok((await comments(c[0].ticket_id)).filter(x => x === 'โปรแกรมบัญชีเปิดไม่ขึ้น').length === 1, 'ข้อความไม่ถูกใส่ซ้ำในแชท');
ok(c[0].tstatus === 'new', 'โหมด collect: บอทบอกว่าแก้แล้ว ระบบไม่ปิดงาน', c[0].tstatus);
r = await bot({ lineUserId: 'Utst6', displayName: 'Jellie - GCF', subject: 'admin_task', detail: 'server ค้างมาดูให้หน่อย' });
ok(r.body.status === 'chat' && !(await casesOf('Utst6'))[0]?.ticket_id, 'บอทส่งเรื่องใหม่ = บทสนทนา ยังไม่เปิด Ticket', JSON.stringify(r.body));
const o6 = await bot({}, `/api/bot/cases/${r.body.caseId}/open`);
c = await casesOf('Utst6');
ok(o6.status === 200 && o6.body.ticketId && o6.body.existing === false && c[0]?.tcust === gcf && o6.body.needCompany === false, 'API /open (ลูกค้าเลือกเปิด ticket ใน VPS): เปิด Ticket + เดาบริษัทจากตัวย่อในชื่อ LINE', JSON.stringify(o6.body));
ok((await bot({}, `/api/bot/cases/${r.body.caseId}/open`)).body.existing === true, 'API /open ซ้ำ = Ticket เดิม');
ok(c[0]?.subject === 'server ค้างมาดูให้หน่อย' || c[0]?.subject?.length > 2 && c[0]?.subject !== 'admin_task', 'หัวข้อ admin_task ถูกแทนด้วยข้อความลูกค้า', c[0]?.subject);
r = await bot({ lineUserId: 'Utst7', displayName: 'Somsak', subject: 'ขอรีโมทหน่อย', detail: 'ขอรีโมทหน่อย' });
ok((await bot({}, `/api/bot/cases/${r.body.caseId}/open`)).body.needCompany === true, 'ไม่รู้บริษัท → needCompany = true (ให้บอทถาม)');
const r2 = await bot({ companyText: 'บริษัท บีบี เคาน์เซล' }, `/api/bot/cases/${r.body.caseId}/company`);
ok(r2.body.matched === true && (await casesOf('Utst7'))[0].tcust === bb, 'คำตอบบริษัทผ่าน API → ใส่บริษัทในงาน', JSON.stringify(r2.body));
const k8 = (await bot({ lineUserId: 'Utst8', displayName: 'X', subject: 'เครื่องช้ามาก', detail: 'เครื่องช้ามาก' })).body.caseId;
await bot({ lineUserId: 'Utst8', displayName: 'X', subject: 'เครื่องช้ามาก', detail: 'เครื่องช้ามาก' }, `/api/bot/cases/${k8}/open`);
const r3 = await bot({ companyText: 'บริษัทที่ไม่มีในระบบ' }, `/api/bot/cases/${k8}/company`);
ok(r3.body.matched === false && (await comments((await casesOf('Utst8'))[0].ticket_id)).some(x => x.includes('ไม่พบในระบบ')), 'บริษัทที่ไม่มีในระบบ → บันทึกภายในให้ทีมเลือกเอง', JSON.stringify(r3.body));
ok((await bot({ lineUserId: 'Utst9', subject: 'ab' })).status === 400, 'ข้อมูลไม่ครบ (หัวข้อสั้น) = 400');

console.log('\n[8] พร้อมกันหลายข้อความ (ทั้ง .20 และบอท) = งานเดียว');
await Promise.all([T.withLock(T.convKey('Utst10', null), () => T.captureEvent(ev('Utst10', 'เน็ตช้ามาก'))), bot({ lineUserId: 'Utst10', displayName: 'คนเดิม', subject: 'บอทส่งต่อให้ทีม', detail: 'เน็ตช้ามาก' }), T.withLock(T.convKey('Utst10', null), () => T.captureEvent(ev('Utst10', 'ช่วยด่วนครับ')))]);
c = await casesOf('Utst10');
ok(c.length === 1, 'ไม่มีบทสนทนาซ้ำ', JSON.stringify(c.map(x => [x.id, x.ticket_id])));
await Promise.all([press('Utst10'), press('Utst10'), bot({}, `/api/bot/cases/${c[0].id}/open`)]);
c = await casesOf('Utst10');
ok(c.length === 1 && c[0].ticket_id && (await q('select count(*)::int n from line_cases where line_user_id = $1 and ticket_id is not null', ['Utst10']))[0].n === 1, 'กดปุ่มรัว ๆ + VPS เปิดพร้อมกัน = Ticket เดียว', JSON.stringify(c.map(x => x.ticket_id)));

console.log('\n[9] เอไอวิเคราะห์บทสนทนา');
const a1 = await T.aiAnalyze('ลูกค้า: ไม่ได้ทั้งหมดเลย\nลูกค้า: ไฟขึ้นครบแล้วแต่เน็ตใช้ไม่ได้');
ok(!!a1 && !!a1.title && a1.title.length <= 80 && a1.category === 'network' && a1.state === 'open' && !!a1.summary && !!a1.next, 'ได้หัวข้อ สรุป หมวด network สิ่งที่ช่างควรทำ และยังไม่จบ', JSON.stringify(a1));
const c1 = (await casesOf('Utst1'))[1]; await T.analyze(c1.id);
const t1new = (await casesOf('Utst1'))[1];
ok(t1new.tsubj !== 'ปริ้นเตอร์เสียอีกแล้ว' && !!t1new.ai, `งานได้หัวข้อจากเอไอ + เก็บผลวิเคราะห์: "${t1new.tsubj}"`);
const raw = (await casesOf('Utst2'))[0]; ok(raw.tsubj === raw.subject, 'หัวข้อในงานกับเคสตรงกัน (เอไอแก้ได้ต่อ)', `${raw.tsubj} / ${raw.subject}`);
await q("update tickets set subject = 'ทีมแก้หัวข้อเอง' where id = $1", [raw.ticket_id]);
await T.captureEvent(ev('Utst2', 'ยังส่งไม่ออกเลยครับ ลองแล้ว'));
await sleep(6000);
ok((await q('select subject from tickets where id = $1', [raw.ticket_id]))[0].subject === 'ทีมแก้หัวข้อเอง', 'เอไอไม่ทับหัวข้อที่ทีมแก้เอง');

console.log('\n[9b] Webhook ที่ .20 ตรวจลายเซ็นเอง (มี Channel secret)');
const hook = async (body, sig) => { const req = Object.assign(Readable.from([Buffer.from(body)]), { method: 'POST', url: '/api/line-bot/callback', headers: { 'x-line-signature': sig } }); let code = 0;
  const res = { writeHead(c) { code = c; }, setHeader() {}, end() {}, statusCode: 200 }; await botRoutes(req, res); return code || res.statusCode; };
const sign = b => createHmac('sha256', process.env.LINE_CHANNEL_SECRET).update(b).digest('base64');
if (!CAPTURE) console.log('  - ข้าม: .20 ปิดการเก็บข้อความจาก webhook (LINE_CAPTURE=0 · webhook ชี้ไป VPS)');
if (CAPTURE) {
await q("update bot_settings set enabled = true, mode = 'collect'");
const hb = JSON.stringify({ events: [ev('Utst11', 'จอฟ้าเปิดไม่ติด')] });
ok(await hook(hb, 'bad-signature') === 401, 'ลายเซ็นผิด = 401 ไม่เก็บ');
ok(await hook(hb, sign(hb)) === 200, 'ลายเซ็นถูก = 200 (โหมด collect ไม่ส่งให้บอท)');
await sleep(1500); ok((await casesOf('Utst11')).length === 1, 'ข้อความถูกเก็บเป็นบทสนทนาโดย .20 เอง');
await q("update bot_settings set mode = 'greet'");
const hb2 = JSON.stringify({ events: [ev('Utst11', 'ยังเปิดไม่ติดครับ')] });
ok(await hook(hb2, sign(hb2)) === 200, 'โหมดอื่น: บอทติดต่อไม่ได้ ก็ยังตอบ LINE 200 และเก็บข้อความ');
await sleep(1500); ok(String((await casesOf('Utst11'))[0]?.detail).includes('ยังเปิดไม่ติดครับ'), 'ข้อความที่สองต่อเข้าบทสนทนาเดิม');
await q("update bot_settings set mode = 'collect'");
// ปุ่มชวนเปิด Ticket: ข้อความที่มี replyToken ในโหมด collect → ส่งปุ่ม (บันทึก prompted_at) · ไม่ส่งซ้ำภายใน 30 นาที · ทักทายไม่ส่ง
const hb3 = JSON.stringify({ events: [{ ...ev('Utst12', 'เน็ตใช้ไม่ได้ครับ'), replyToken: 'rt-1' }] });
await hook(hb3, sign(hb3)); await sleep(1500);
const p12 = (await casesOf('Utst12'))[0]?.prompted_at;
ok(!!p12, 'โหมด collect: .20 ส่งปุ่ม "เปิด Ticket" ให้ลูกค้า (บันทึกเวลา)');
ok(p12 && await T.maybePrompt((await casesOf('Utst12'))[0].id, async () => true, 'ยังใช้ไม่ได้') === false, 'ไม่ส่งปุ่มซ้ำภายใน 30 นาที');
const hb4 = JSON.stringify({ events: [{ ...ev('Utst12', 'เปิด Ticket'), replyToken: 'rt-3' }] });
ok(await hook(hb4, sign(hb4)) === 200, 'ปุ่มที่ลูกค้ากด (ข้อความ "เปิด Ticket") ผ่าน webhook = 200');
await sleep(1500); ok(!!(await casesOf('Utst12'))[0]?.ticket_id, 'กดปุ่มผ่าน webhook = เปิด Ticket');
}
// แชทกลุ่มลูกค้า: ส่งปุ่มเฉพาะข้อความขอความช่วยเหลือ/แท็กบอท · แชท 1:1 ส่งได้ทุกข้อความที่ไม่ใช่คำทักทาย
ok(T.wantsHelp(ev('Utst14', 'พรุ่งนี้ประชุมกี่โมง', { gid: 'Ctst2' }), 'พรุ่งนี้ประชุมกี่โมง') === false, 'กลุ่ม: คุยกันเองเรื่องอื่น = ไม่ส่งปุ่ม');
ok(T.wantsHelp(ev('Utst14', 'ปริ้นเตอร์ห้องบัญชีพิมพ์ไม่ออก', { gid: 'Ctst2' }), 'ปริ้นเตอร์ห้องบัญชีพิมพ์ไม่ออก') === true, 'กลุ่ม: แจ้งปัญหาไอที = ส่งปุ่ม');
ok(T.wantsHelp({ ...ev('Utst14', '@Guru ดูให้หน่อย', { gid: 'Ctst2' }), message: { type: 'text', text: '@Guru ดูให้หน่อย', mention: { mentionees: [{ isSelf: true }] } } }, '@Guru ดูให้หน่อย') === true, 'กลุ่ม: แท็กบอท = ส่งปุ่ม');
ok(T.wantsHelp(ev('Utst14', 'พรุ่งนี้ประชุมกี่โมง'), 'พรุ่งนี้ประชุมกี่โมง') === true, 'แชท 1:1 = ส่งปุ่มได้');
// ข้อความก่อนกดปุ่มหลายข้อความ → แชทในงานเรียงทีละข้อความ ตามลำดับเวลา
await T.captureEvent(ev('Utst15', 'Outlook เปิดไม่ขึ้นครับ')); await T.captureEvent(ev('Utst15', 'ขึ้น error 0x800CCC0E')); await T.captureEvent(ev('Utst15', '', { mtype: 'image' }));
await press('Utst15');
ok(JSON.stringify(await comments((await casesOf('Utst15'))[0].ticket_id)) === JSON.stringify(['Outlook เปิดไม่ขึ้นครับ', 'ขึ้น error 0x800CCC0E', '[ส่งรูปภาพ]']), 'แชทก่อนกดปุ่ม = เข้า Ticket ทีละข้อความ เรียงถูก', JSON.stringify(await comments((await casesOf('Utst15'))[0].ticket_id)));
// กลุ่มทีม (TEAM_LINE_GROUP_ID) ไม่ใช่งานลูกค้า
await T.captureEvent(ev('Utst13', 'ใครว่างรับงานนี้หน่อย', { gid: process.env.TEAM_LINE_GROUP_ID }));
ok((await casesOf('Utst13')).length === 0, 'ข้อความในกลุ่มทีม = ไม่เก็บเป็นงาน');

console.log('\n[10] การมองเห็นของช่าง (เงื่อนไขเดียวกับระบบ)');
const tech = (await q("select id from users where role = 'technician' and not removed limit 1"))[0].id;
const vis = await q(`select t.id from tickets t where to_jsonb(t)->>'deleted_at' is null and (t.assignee_id = $1 or exists (select 1 from ticket_techs x where x.ticket_id = t.id and x.user_id = $1) or exists (select 1 from line_cases lc where lc.ticket_id = t.id))`, [tech]);
const mine = (await casesOf('Utst6'))[0].ticket_id;
ok(vis.some(v => v.id === mine), 'ช่างเห็นงาน LINE ที่ไม่ใช่ของตัวเอง');

console.log('\n[11] ช่างตอบจากทิกเก็ต → กำลังทำ · ลูกค้ายืนยัน / แชทเงียบ → ไม่ปิดเอง (ผู้รับเรื่องปิดเองเท่านั้น)');
delete process.env.LINE_CHANNEL_TOKEN; delete process.env.LINE_AI_AUTOCLOSE; delete process.env.LINE_IDLE_CLOSE_HOURS;
const techU = (await q("select id, name, role from users where role = 'technician' and not removed limit 1"))[0];
const tst = tid => q('select status, assignee_id from tickets where id = $1', [tid]).then(r => r[0]);
await T.captureEvent(ev('Utst20', 'Outlook ส่งเมลไม่ออกครับ')); await press('Utst20');
const k20 = (await casesOf('Utst20'))[0];
await q("insert into comments (ticket_id, by_user, vis, text) values ($1,$2,'public',$3)", [k20.ticket_id, techU.id, 'ลองปิดเปิด Outlook ใหม่แล้วส่งอีกทีครับ']);
ok(await T.lineStaffReply(k20.ticket_id, techU, 'ลองปิดเปิด Outlook ใหม่แล้วส่งอีกทีครับ') === 'not_configured', 'ยังไม่มี LINE_CHANNEL_TOKEN = บันทึกในทิกเก็ตอย่างเดียว');
let s20 = await tst(k20.ticket_id);
ok(s20.status === 'in_progress' && s20.assignee_id === techU.id, 'ช่างตอบลูกค้า = "กำลังทำ" + เป็นผู้รับงานอัตโนมัติ', JSON.stringify(s20));
ok((await T.transcriptOf({ ticket_id: k20.ticket_id })).includes('ช่าง: ลองปิดเปิด'), 'บทสนทนาให้เอไอมีทั้งฝั่งลูกค้าและช่าง');
await T.captureEvent(ev('Utst20', 'ได้แล้วครับ ขอบคุณมากครับ'));
await T.analyze(k20.id);
s20 = await tst(k20.ticket_id);
ok(s20.status === 'in_progress', 'ลูกค้ายืนยันว่าใช้ได้แล้ว = ไม่ปิดเอง (ผู้รับเรื่องปิดบนเว็บ)', JSON.stringify(s20));
ok((await casesOf('Utst20'))[0].ai?.state === 'resolved', 'เก็บผลเอไอว่าจบงานแล้ว (ใช้เตือนปิดงาน 17:00)', JSON.stringify((await casesOf('Utst20'))[0].ai));
await T.captureEvent(ev('Utst20', 'เครื่องพิมพ์เสียอีกเครื่องครับ'));
ok((await casesOf('Utst20')).length === 1 && (await comments(k20.ticket_id)).includes('เครื่องพิมพ์เสียอีกเครื่องครับ'), 'Ticket ยังเปิดอยู่ = ข้อความต่อเข้า Ticket เดิม');
await T.captureEvent(ev('Utst21', 'อินเทอร์เน็ตใช้ไม่ได้ทั้งออฟฟิศครับ')); await press('Utst21');
await T.captureEvent(ev('Utst21', 'ขอบคุณครับ รอนะครับ'));
const k21 = (await casesOf('Utst21'))[0]; await T.analyze(k21.id);
ok((await tst(k21.ticket_id)).status !== 'closed', '"ขอบคุณ รอนะครับ" ระหว่างรอช่าง = ไม่ปิดงาน');
await q("update tickets set status = 'in_progress', assignee_id = $2 where id = $1", [k21.ticket_id, techU.id]);
await q("update comments set at = now() - interval '25 hours' where ticket_id = $1", [k21.ticket_id]); await q("update ticket_history set at = now() - interval '25 hours' where ticket_id = $1", [k21.ticket_id]);
ok(await T.idleSweep() === 0 && (await tst(k21.ticket_id)).status === 'in_progress', 'แชทเงียบเกิน 24 ชม. = ไม่ปิดเอง (ค่าเริ่ม LINE_IDLE_CLOSE_HOURS=0)');
await T.captureEvent(ev('Utst22', 'คอมเปิดไม่ติดครับ')); await press('Utst22');
const k22 = (await casesOf('Utst22'))[0];
await q("update comments set at = now() - interval '30 hours' where ticket_id = $1", [k22.ticket_id]); await q("update ticket_history set at = now() - interval '30 hours' where ticket_id = $1", [k22.ticket_id]);
await T.idleSweep();
ok((await tst(k22.ticket_id)).status === 'new', 'งานที่ยังไม่มีคนรับ ไม่ถูกปิดเพราะเงียบ');

console.log('\n[12] รูปที่บอทส่งตามมาในเรื่องเดิม');
const jpg = 'data:image/jpeg;base64,' + Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(120, 7)]).toString('base64');
await T.captureEvent(ev('Utst30', 'จอดับครับ')); await press('Utst30');
await T.captureEvent(ev('Utst30', '', { mtype: 'image' }));
const k30 = (await casesOf('Utst30'))[0];
ok(await T.attachPhotos(k30.ticket_id, [jpg]) === 1, 'แนบรูปได้');
const pc = await q("select m.text, (select count(*) from photos p where p.id like m.ticket_id || ':c' || m.id || ':%')::int as n from comments m where m.ticket_id = $1 and m.text = '[ส่งรูปภาพ]'", [k30.ticket_id]);
ok(pc.length === 1 && pc[0].n === 1, 'รูปผูกกับข้อความ [ส่งรูปภาพ] ที่ .20 เก็บไว้ ไม่สร้างข้อความซ้ำ', JSON.stringify(pc));
await T.attachPhotos(k30.ticket_id, [jpg]);
ok((await q("select count(*)::int n from comments where ticket_id = $1 and text = '[ส่งรูปภาพ]'", [k30.ticket_id]))[0].n === 2, 'รูปชุดใหม่ (ไม่มีข้อความรอผูก) = สร้างข้อความรูปใหม่');
await q("delete from photos where id like $1", [k30.ticket_id + ':%']);

console.log('\n[13] ลูกค้ากด "แก้ไขแล้ว" · สถานะ · กล่องการแก้ไขปัญหา · เตือนปิดงาน 17:00');
const t22 = (await casesOf('Utst22'))[0].ticket_id;
ok((await T.ticketsOf('Utst22', null)).some(x => x.id === t22), 'ดูสถานะ = เห็น Ticket ที่เปิดอยู่ของตัวเอง');
ok(!(await T.ticketsOf('Utst22', null)).some(x => x.id === k20.ticket_id), 'ไม่เห็น Ticket ของคนอื่น');
await press('Utst22', {}, `gt=solved&t=${k20.ticket_id}`);
ok(!(await casesOf('Utst20'))[0].ai?.customerDone, 'กด "แก้ไขแล้ว" ของ Ticket คนอื่น = ไม่มีผล');
await press('Utst20', {}, `gt=solved&t=${k20.ticket_id}`);
ok(!!(await casesOf('Utst20'))[0].ai?.customerDone && (await tst(k20.ticket_id)).status !== 'closed', 'ลูกค้ากด "แก้ไขแล้ว" = แจ้งเจ้าหน้าที่ ไม่ปิดเอง');
ok((await comments(k20.ticket_id)).some(x => x.includes('ลูกค้าแจ้งว่าแก้ไขแล้ว')), 'บันทึกลงแชทในงาน');
await T.analyze(k20.id);
ok(!!(await casesOf('Utst20'))[0].ai?.customerDone, 'เอไอวิเคราะห์ใหม่ ไม่ลบสถานะ "ลูกค้ากดแก้ไขแล้ว"');
await q("update tickets set resolution = 'ล้างคิวพิมพ์และตั้งค่า SMTP ใหม่ ทดสอบส่งผ่าน' where id = $1", [t22]);
const rem = await T.sendCloseReminders({ dry: true, force: true });
ok(rem.count >= 2 && rem.text.includes(k20.ticket_id) && rem.text.includes(t22),'เตือนปิดงาน: มีงานที่ลูกค้ากดแก้ไขแล้ว + งานที่บันทึกการแก้ไขแล้ว', JSON.stringify({ count: rem.count }));
ok(!rem.text.includes(k21.ticket_id), 'งานที่ยังไม่เสร็จ (ไม่มีสัญญาณ) ไม่อยู่ในรายการเตือน');

console.log('\n[15] ปุ่มแบบข้อความ ผ่านทาง VPS (webhook ชี้ไป VPS → VPS ส่งต่อทุกข้อความมาที่ /api/bot/cases)');
await bot({ lineUserId: 'Utst50', displayName: 'Mew', subject: 'ปริ้นไม่ออก', detail: 'ปริ้นไม่ออกครับ' });
ok(!(await casesOf('Utst50'))[0]?.ticket_id, 'ข้อความปัญหา = ยังไม่เปิด Ticket');
const o50 = await bot({ lineUserId: 'Utst50', displayName: 'Mew', subject: 'เปิด Ticket', detail: 'เปิด Ticket' });
const c50 = await casesOf('Utst50');
ok(o50.status === 200 && o50.body.command === 'open' && o50.body.ticketId && c50.length === 1 && c50[0].ticket_id === o50.body.ticketId, 'ลูกค้ากดปุ่ม "เปิด Ticket" (VPS ส่งต่อ) = เปิด Ticket จากบทสนทนาเดิม', JSON.stringify(o50.body));
ok(!(await comments(c50[0].ticket_id)).includes('เปิด Ticket'), 'ข้อความ "เปิด Ticket" ไม่ปนในแชทของงาน');
ok((await bot({ lineUserId: 'Utst50', subject: 'เปิด Ticket', detail: 'เปิด Ticket' })).body.ticketId === o50.body.ticketId, 'กดซ้ำ = Ticket เดิม');
ok((await bot({ lineUserId: 'Utst50', subject: 'ดูสถานะ Ticket', detail: 'ดูสถานะ Ticket' })).body.command === 'status', 'ปุ่ม "ดูสถานะ Ticket" = คำสั่งสถานะ');
await bot({ lineUserId: 'Utst50', subject: `${o50.body.ticketId} แก้ไขแล้ว`, detail: `${o50.body.ticketId} แก้ไขแล้ว` });
ok(!!(await casesOf('Utst50'))[0].ai?.customerDone && (await q('select status from tickets where id = $1', [o50.body.ticketId]))[0].status !== 'closed', 'ปุ่ม "แก้ไขแล้ว" (VPS ส่งต่อ) = แจ้งเจ้าหน้าที่ ไม่ปิดเอง');
const o51 = await bot({ lineUserId: 'Utst51', subject: 'เปิด Ticket', detail: 'เปิด Ticket' });
ok(o51.body.ticketId && (await casesOf('Utst51')).length === 1, 'กดปุ่มโดยยังไม่เคยคุย = เปิด Ticket ใหม่ได้', JSON.stringify(o51.body));

console.log('\n[14] AI บน VPS ถามข้อมูลครบก่อนเปิด Ticket (บริษัท / เบอร์ / ปัญหา / ความต้องการ)');
const get = path => fetch('http://127.0.0.1:4000' + path, { headers: { authorization: `Bearer ${TOKEN}` } }).then(async x => ({ status: x.status, body: await x.json() }));
const k40 = (await bot({ lineUserId: 'Utst40', displayName: 'Nok', subject: 'VPN ต่อไม่ได้', detail: 'VPN ต่อไม่ได้ครับ' })).body.caseId;
let g40 = await get(`/api/bot/cases/${k40}`);
ok(g40.status === 200 && g40.body.status === 'chat' && g40.body.companyKnown === false, 'ชื่อ LINE ไม่มีบริษัท = companyKnown false (AI ต้องถาม)', JSON.stringify(g40.body));
const i40 = await bot({ name: 'Nok', company: 'บริษัท บีบี เคาน์เซล', phone: '081-234-5678', problem: 'VPN ต่อไม่ได้ ขึ้น error 809', need: 'remote' }, `/api/bot/cases/${k40}/intake`);
ok(i40.status === 200 && i40.body.company?.matched === true, 'ส่งข้อมูลที่ถามได้ → ใส่บริษัทที่ลูกค้าบอก', JSON.stringify(i40.body));
g40 = await get(`/api/bot/cases/${k40}`);
ok(g40.body.companyKnown === true && /บีบี/.test(g40.body.company ?? ''), 'หลังลูกค้าบอกบริษัท = companyKnown true', JSON.stringify(g40.body));
await press('Utst40');
const c40 = (await casesOf('Utst40'))[0];
ok(c40.ticket_id && c40.tcust === bb, 'กดปุ่มเปิด Ticket → งานอยู่บริษัทที่ลูกค้าบอก', `${c40.ticket_id} ${c40.tcust}`);
const n40 = await q("select text, vis from comments where ticket_id = $1 and vis = 'internal'", [c40.ticket_id]);
ok(n40.length === 1 && n40[0].text.includes('0812345678') && n40[0].text.includes('ให้รีโมทแก้ไข') && n40[0].text.includes('error 809'), 'บันทึกภายใน = ชื่อ บริษัท เบอร์ ปัญหา ความต้องการ (ทีมเห็นเท่านั้น)', JSON.stringify(n40));
ok((await q("select 1 from comments where ticket_id = $1 and vis = 'public' and text like '%0812345678%'", [c40.ticket_id])).length === 0, 'เบอร์ลูกค้าไม่อยู่ในแชทสาธารณะ');
const k41 = (await bot({ lineUserId: 'Utst41', displayName: 'Jellie - GCF', subject: 'จอฟ้า', detail: 'จอฟ้าครับ' })).body.caseId;
ok((await get(`/api/bot/cases/${k41}`)).body.companyKnown === true, 'ชื่อ LINE มีบริษัทต่อท้าย (Jellie - GCF) = ไม่ต้องถามบริษัท');
ok((await bot({ phone: 'abc', phoneDeclined: true, need: 'fix' }, `/api/bot/cases/${k41}/intake`)).status === 200, 'ลูกค้าไม่สะดวกให้เบอร์ = ส่งได้');
await press('Utst41');
const n41 = await q("select text from comments where ticket_id = $1 and vis = 'internal'", [(await casesOf('Utst41'))[0].ticket_id]);
ok(n41[0]?.text.includes('ลูกค้าไม่สะดวกให้') && n41[0]?.text.includes('ให้แก้ปัญหา'), 'บันทึกว่าลูกค้าไม่สะดวกให้เบอร์', JSON.stringify(n41));

} catch (err) {
  fail++; fails.push(`หยุดกลางทาง: ${err.message}`); console.log('  ✗ หยุดกลางทาง', err.stack?.split('\n').slice(0, 3).join(' | '));
} finally {
  await q('update bot_settings set enabled = $1, mode = $2', [settings0.enabled, settings0.mode]);
  console.log(`\nคืนโหมดเอไอ: ${settings0.enabled ? 'เปิด' : 'ปิด'} · ${settings0.mode}`);
}
const n = await cleanup();
console.log(`\nลบงานทดสอบ ${n} งาน · ผล: ผ่าน ${pass} / ไม่ผ่าน ${fail}`);
if (fail) console.log('ไม่ผ่าน:', fails.join(' | '));
await pool.end(); process.exit(fail ? 1 : 0);
