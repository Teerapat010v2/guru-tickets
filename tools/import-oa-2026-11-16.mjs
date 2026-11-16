/* นำเข้าแชท LINE OA วันที่ 16 พ.ย. 2026 (สรุปจากหน้า chat.line.biz) เข้าระบบทริกเก็ต
   ข้อความลูกค้า = แชทสาธารณะในงาน · ข้อความทีมงาน = บันทึกภายใน · เอไอวิเคราะห์ · ปิดงานที่จบแล้ว · ผูกลิงก์ห้องแชท */
const { pool, inTx, audit } = await import('/opt/guru-service/backend/src/database/pool.ts');
const { __test: T } = await import('/opt/guru-service/backend/src/modules/line/bot.routes.ts');
const { randomBytes } = await import('node:crypto');
const BOT = 'ubot-line', BASE = 'https://chat.line.biz/Ubcd52c2f9944852fbd06ca5274669929/chat/';
const DAY = '2026-11-16', at = (hm, i = 0) => new Date(new Date(`${DAY}T${hm}:00+07:00`).getTime() + i * 20000).toISOString();
const DRY = process.argv.includes('--dry');

const CHATS = [
  { name: 'Kim - Honda TCJ', cust: 'Cdba70f3d', room: 'U49e93d42d07e293871cac1a4bcd51a91', t: '14:41', done: false,
    msgs: ['รบกวนเจ้าหน้าที่ตรวจสอบข้อมูลให้หน่อย', '[ส่งรูปภาพ]', 'เปิดไฟล์pdf ไม่ได้เป็นบางไฟล์ เป็นหลายเครื่อง ตอนนี้เจอ3เครื่องค่ะ', 'ได้คะ cp076', '[ส่งรูปภาพ]', 'ได้ปกติ', 'ได้ ขอแค่เปิดไฟล์ได้', 'สังเกตุว่ามันเป็นเฉพาะไฟล์ใหม่', 'ไฟล์เก่าๆ ไม่เป็น', 'ไฟล์อื่นที่โหลดว่าไว้ก็เป็นค่ะ เดี๋ยวลองโหลดให้ดูไหมคะ', 'เป็นเฉพาะไฟล์ที่มาจากระบบSAP', 'ลองแล้วยังไม่หายคะ วันนี้ไม่ทำแล้วนะคะเดี๋ยวพรุ่งนี้ติดต่อไปใหม่'],
    team: ['ขอรีโมทเข้าไปดูให้ครับ', 'ส่งหน้าจอrustdeskให้หน่อยครับ', 'ขึ้นว่าออฟไลน์ครับได้ต่อเน็ตไหม', 'ได้โปรแกรมอื่นแทนได้ไหมครับ สำหรับpdf', 'ก่อนหน้านี้เปิดได้ไหมครับ', 'เคยเปิดไฟล์นี้มาก่อนไหมครับ ในเครื่องนี้', 'ไฟล์เสียครับ', 'แล้วก่อนหน้านี้ไฟล์นี้เปิดได้ไหมครับ', 'ลองดูครับ', 'กรอกรหัสให้หน่อยครับจะลองเข้าไปดูที่ตั้งค่า', 'ไฟล์ไหนครับที่จะโหลด', 'ลองดูอีกทีครับ', 'ลองปิดโปรแกรมแล้วรีสตาร์ทเครื่องหน่อยครับ', 'ครับ'],
    note: 'ยังไม่จบ: PDF จากระบบ SAP ยังเปิดไม่ได้ ลูกค้าจะติดต่อใหม่พรุ่งนี้' },
  { name: 'Bell - BB Counsel', cust: 'C86ad4f1f', room: 'U8f607ac7a4bb19079aaf5d4b2c7dbd61', t: '14:34', done: false,
    msgs: ['สวัสดีค่ะ พอดีเครื่องของคุณยศเสริชเมลใน tab ค้นหาของ outlook ไม่ขึ้นอะค่ะ', '1920513859', 'ตรงไหนนะคะ', '[ส่งรูปภาพ]', '[ส่งรูปภาพ]', 'กดเปิดเข้ามาแล้วเป็นงี้ค่ะ', 'พอเสริชชื่อเมลอะค่ะ ปกติจะมีขึ้นเป็น suggestion แต่พอพิมพ์ไม่มีอะไรขึ้นมาเลยอะค่ะ', 'ไม่แน่ใจเห็นที่จอหน้าoutlookไหมคะ', 'พอเห็นภาพไหมนะคะที่อธิบาย', 'รบกวนช่วยดูให้ถึง15.20ได้ไหมคะ เพราะเดี๋ยวมีประชุมตอน 15.30 แล้วเดี๋ยวยังไงแจ้งให้เข้ามาดูอีกทีค่ะ', 'เดี๋ยขออนุญาตแจ้งให้เข้ามาแก้อีกทีนะคะ', 'ก่อนหน้านี้ลอง2รอบแล้วค่ะ', 'ได้ค่ะ เดี๋ยวลองดูค่ะ', '[ส่งสติกเกอร์]'],
    team: ['ขอรีโมทเข้าไปดูให้ครับ', 'ถ่านหน้า rustdesk มาหน่อยครับ', 'ไม่ใช่ครับ เสิร์ชในช่องค้นหาบน windows ว่า rustdesk ครับโปรแกรมสีฟ้าที่ติดตั้งให้ใหม่', '[รูปภาพ]', 'รบกวนอัพเดตหน่อยครับ', 'อธิบายเพิ่มได้ไหมครับ', 'เห็นครับ', 'เข้าใจแล้วครับ', 'ลอง restart คอมสักรอบดูไหมครับ', 'ครับผม', 'โอเคครับ', 'ถ้ายังไงลองใช้งานผ่านตัวเว็บว่าขึ้น suggestion ปกติไหมครับ'],
    note: 'ยังไม่จบ: ค้นหาเมลใน Outlook ยังไม่ขึ้น ลูกค้าจะลองผ่านเว็บและแจ้งให้เข้ามาดูใหม่' },
  { name: 'Jellie - GCF', cust: 'C8f6ec8d9', room: 'Ub4cc91ba4895314648e6470fba371c84', t: '15:02', done: false,
    msgs: ['สวัสดีครับ อยากเพิ่ม email user สามารถสมัครแล้วเริ่มเลยได้มั้ยครับ', 'ใช้เพิ่มแค่ 1 ครับ ทำได้มั้ย'],
    team: ['เพิ่ม อีกกี่ user ครับ', 'แนะนำ ให้ซื้อ เผื่อ ด้วย', 'ทำได้ แต่ต้องรอ ทำใบเสอนราคา และ order 3-5วันทำการ', 'แนะนำให้ซื้อเผื่อ เป็น 2 user'],
    note: 'ยังไม่จบ: แจ้งขั้นตอนแล้ว รอลูกค้าตัดสินใจเรื่องใบเสนอราคา' },
  { name: 'Kng', cust: 'Cf19c4984', room: 'Uabf5a9403bc6b9a7866626585b40238e', t: '13:46', done: false,
    msgs: ['รบกวนขอตัวติดตั้ง Antivirus ของบริษัท และขอเพิ่ม Serial Number เครื่อง Mac ในระบบ VPN ค่ะ เนื่องจากตอนนี้ต่อ GlobalProtect ได้แต่เข้า Database ไม่ได้ และขึ้นแจ้งเตือน Antivirus NOT COMPLIANCE กับ Serial Number NOT COMPLIANCE ค่ะ', 'ต้องส่งข้อมูลส่วนไหนให้เพิ่มไหมคะ ในการขอตัวติดตั้งนี้', 'ดุษฎี ถุงจันทร์แก้ว 0868541757 บริษัท cube softech', 'mac ค่ะ', 'ค่ะ'],
    team: ['[ตอบอัตโนมัติ: ขอบคุณที่เป็นเพื่อนกับ Guru IT Support]', 'แจ้ง ชื่อ เบอร์ ติดต่อ บริษัท ด้วยครับ', 'เครื่อง mac หรือ windows ครับ', 'พรุ่งนี้ ทักมาใหม่ นะครับ', 'วันนี้ ตารางแน่น'],
    note: 'ยังไม่จบ: ทีมงานให้ทักมาใหม่พรุ่งนี้' },
  { name: 'Tew - Seagull BKK', cust: 'Cadf516a0', room: 'Ua5b4ca10d45bd6558a2e3e80ff109137', t: '14:47', done: false,
    msgs: ['[อ้างอิง: เดี๋ยวส่งทีมงาน ให้เข้าไปดูให้วันจันทร์ ครับ] วันนี้จะเข้ามามั้ยคะ'],
    team: ['วันนี้ ติดงานของ สะเดา ครับ', 'ยังไม่เสร็จ'],
    note: 'ยังไม่จบ: ลูกค้ารอทีมงานเข้าไปดู วันนี้ทีมติดงานที่สะเดา' },
  { name: 'LookMhee - Seagull', cust: 'Cadf516a0', room: 'U15de292682a5a968f69c721a9969ae49', t: '13:27', done: true,
    msgs: ['[ส่งรูปภาพ]', 'ได้แล้วค่ะ'],
    team: ['[อ้างอิงรูปของลูกค้า] รบกวน ลองปิด เปิด outlook ใหม่ ครับ'],
    note: 'จบ: ปิดเปิด Outlook ใหม่แล้วใช้งานได้' },
  { name: 'Admin_NTP Trinity', cust: 'C3523ba38', room: 'Uc17880185df4b18459b661597c0b2470', t: '10:54', done: false,
    msgs: ['rustdesk 1470362267 รีโมทมาทำให้หน่อยค่ะ ยังไม่มี scan เป็นเครื่องสำรอง', 'Scan ผ่าน Kyocera'],
    team: ['รบกวนขอเป็นช่วงบ่ายครับ (11:19)', '[สติกเกอร์]', 'พร้อมรีโมท ละคับ (13:18)'],
    note: 'ยังไม่จบ: ทีมงานแจ้งพร้อมรีโมท 13:18 ยังไม่เห็นลูกค้าตอบ' },
  { name: 'พีพี653 -BB Counsel', cust: 'C86ad4f1f', room: 'U644dca4d71aff6bb11d59b3592cd4e49', t: '10:49', done: true,
    msgs: ['[ส่งรูปภาพ]', 'สวัสดีค่ะ เครื่องพนักงานเข้า Outlook ไม่ได้ค่า', 'กดปุ่มน้ำเงิน repair now แล้วก็ยังขึ้นแบบเดิมค่ะ', 'แก้ไขอย่างไรได้บ้างคะ', '[ส่งรูปภาพ]', 'โอเคค่ะ', 'รีสตาทใช่ไหมคะ', '[ส่งรูปภาพ]', 'Accept ไหมคะ', '[ส่งรูปภาพ]', 'Yes ไหมคะ', '[ส่งรูปภาพ]', 'ได้ไหมคะ', 'ขอบคุณค่ะ'],
    team: ['รบกวนแคปภาพ id rustdesk ให้หน่อยครับ', 'ถ้ายังไม่มีรบกวนเข้าไปโหลดให้หน่อยครับ https://rustdesk.com/', 'กดรับให้หน่อยครับ', 'สักครู่น่ะครับ', 'กดรับให้หน่อยครับ', 'รบกวน รีบูท เครื่องให้หน่อยครับ', 'กด install ให้หน่อยครับ ตรง rusdesk', 'ใช่ครับ', 'ใช่ครับ', 'สักครู่น่ะครับ', 'กดรับให้อีกที', '[รูปภาพ]', 'เรียบร้อยครับ ใช้งาน ได้แล้ว'],
    note: 'จบ: รีโมทแก้ Outlook เข้าไม่ได้ ใช้งานได้แล้ว' },
  { name: 'Nan - Veritas Law', cust: 'Cb46504eb', room: 'U9f0ccc69733336a13000bdf186671f46', t: '10:39', done: true,
    msgs: ['มันไม่มี icon outlook ค่ะ คลิกตรงไหนคะ มันไม่มีให้เปิดค่า', 'สักครู่ค่า ทำอยู่นะคะ แป๊บ', 'ไม่ได้นะคะ เหมือนเดิม', '[ส่งรูปภาพ]', 'ตามที่เห็นเลยค่ะ สามารถ on site ได้ไหมคะ', 'มันกดอะไรไม่ได้ค้า แค่กดปุ่มที cpu เข้ามา on site ได้ไหมคะ ใน package เขียนว่า มี on site ฉุกเฉินได้ 1 ครั้ง', 'คลิกไม่ได้ค่ะ', 'เครื่องอะไรคะ คุณเรืองฤทธิ? มีพาสเวิดค่ะ กดหลายรอบแล้วค่ะ เลยถามว่ามาหน้างานได้ไหม เกิดจากอะไร', '[โทร 1:53 นาที]', 'ขอบคุณมากค่า'],
    team: ['outlook ครับ', 'สักครู่น่ะครับ', 'รบกวนช่วยกดรีสตาร์ทคอมให้หน่อยครับ', 'รบกวนเปิด rustdesk แล้วแคปเลข id ให้หน่อยครับ', 'รอสักครู่ครับ', 'คอมค้างใช่ไหมครับ', 'รีสตาร์ทคอมได้ไหมครับ', 'สักครู่ครับ', 'กดปุ่มเปิดหน้าเครื่องได้ไหมครับ', 'แล้วกดเปิดใหม่', '[คำขอการโทร]', '[รูปภาพ]', '[รูปภาพ]', 'เครื่องคุณใหญ่ ใช้งานได้ปกติแล้วนะครับ', 'outlook ไม่ค้างแล้ว'],
    note: 'จบ: คอม/Outlook ค้าง แก้ผ่านรีโมทและโทรคุย ใช้งานได้ปกติแล้ว' },
  { name: 'Seela - Seagull', cust: 'Cadf516a0', room: 'Udc5c07b50c5f4f5a2b222a181a560144', t: '10:10', done: false,
    msgs: ['[อ้างอิงรูป] อันนี้ค่ะ', 'เด่วพี่แมนถ่ายรูปส่งให้ค่ะ', 'LEXUS', 'เลคซัด โลจิสติก', 'ทำได้มั้ยค่ะ'],
    team: ['มีบิล ชำระ รายเดือนมั้ยครับ', 'ลงในนามบริษัทอะไรครับ', 'ผมถือสายอยู่กับ 3bb', 'ชื่อ บริษัท ที่สะเดา ใช้ชื่ออะไรครับ'],
    note: 'ยังไม่จบ: (สาขาสะเดา · ชื่อ LEXUS / เลคซัด โลจิสติก) ลูกค้าถาม "ทำได้มั้ยค่ะ" เมื่อ 11:03 ยังไม่เห็นคำตอบ' },
  { name: 'Toeii - NTP/AA', group: 'Guru IT X NTP(4)', cust: 'C3523ba38', room: 'C7ff4f0ef80533c9e369b23f0ca74473a', t: '10:53', done: false,
    msgs: ['โฟลเดอร์ ADMIN', '[ส่งรูปภาพ]', 'STAFF กับ Eeveryone ทำไม read ได้', 'เครื่องใครอ่ะ'],
    team: ['(Autis (LAEM) ในกลุ่ม) อันนี้ copy จาก ใน NAS หรือป่าวครับ', 'ไม่มีของใคร เอาออกได้ครับ', 'มันผูกอยู่กับ folder ไหนครับ', 'ถ้าไม่ผูก กับ folder ก็เข้าไม่ได้ นะครับ'],
    note: 'ยังไม่จบ: ทีมงานอธิบายสิทธิ์โฟลเดอร์แล้ว ยังไม่เห็นลูกค้าตอบกลับ' },
];
// งานที่มีอยู่แล้วในระบบ
const T1043 = { ticket: 'T-1043', room: 'U006045d1b5b4a44039db1de521903181', done: true,
  more: ['ค่ะ', 'ค่ะ', 'ยังไม่หายค่ะ', '[ส่งรูปภาพ]', 'ยังเลยค่ะ', 'ได้แล้วค่ะ', 'ใช้ใน edge'],
  team: ['ไลน์ AO มีปัญหาอะไรครับ ขึ้นข้อความอะไรหรือเปล่า', 'คือไลน์ AO ที่เครื่องเดิมใช้ไม่ได้ แล้วตอนนี้ใช้เครื่องอื่นไม่ได้ด้วยใช่ไหมครับ', 'ลองปิดเปิดแอป Line แล้วลองใหม่ครับ ถ้ายังไม่ได้ลองรีสตาร์ตเครื่องดูด้วยนะ', 'เป็นยังไงครับ เล่าอาการเพิ่มหน่อย หรือแคปหน้าจอมาให้ดูก็ได้', 'เดี๋ยวเข้าไปดูให้ครับ', 'สักครู่ครับ', 'ขอชื่อบริษัทหน่อยครับ จะได้ส่งเรื่องให้ทีมถูก', 'รับเรื่องแล้วครับ เลขงาน T-1043 ทีมงานจะติดต่อกลับ', 'รับทราบครับ ส่งให้ทีมดูแลต่อแล้วนะ บอกชื่อ ที่อยู่ และอาการไปให้ด้วยครับ', 'ครับ', 'กดรับให้หน่อยครับ', 'รบกวนกดรับให้อีกรอบครับ', 'ลองเช็คดูอีกทีว่าหายยังครับ', 'ช่วยเปิดrustdesk แล้วแคปเลขidและรหัสให้หน่อยครับ', 'รับหน่อยครับ', 'ลองเช็คดูอีกทีครับ', 'ลองเปลี่ยนเบราว์เซอร์ไปใช้ edge ดูครับ'],
  note: 'จบ: ใช้งานได้เมื่อเปลี่ยนไปใช้ Edge' };
const T1035 = { ticket: 'T-1035', room: 'U7025c01bbff8040ab0e327d582967df0' };

const q = async (sql, p = []) => (await pool.query(sql, p)).rows;
const teamNote = (team, note) => `ข้อความที่ทีมงานตอบใน LINE (นำเข้าจากหน้าแชท OA วันที่ 16 พ.ย.):\n${team.map(x => `- ${x}`).join('\n')}\n\nสรุป: ${note}`;
const out = [];

if (DRY) { console.log('DRY RUN', CHATS.length, 'chats'); process.exit(0); }

for (const c of CHATS) {
  if ((await q("select 1 from line_cases where line_user_id = $1 and src = 'oa-import'", [c.room])).length) { out.push(`${c.name}: มีอยู่แล้ว ข้าม`); continue; }
  const id = 'LC-' + randomBytes(5).toString('hex');
  const cs = { id, src: 'oa-import', line_user_id: c.room, display_name: c.name, company_text: null, subject: c.msgs.find(m => !m.startsWith('[')) ?? c.name,
    detail: c.msgs.join('\n'), group_id: c.group ? c.room : null, group_name: c.group ?? null, category: 'other', priority: 'medium', ai_note: null, by_bot: false, solution: null, photos: [] };
  const first = { ...cs, detail: c.msgs[0] };
  const r = await T.intake(first, c.cust);
  const tid = r.ticketId;
  await q(`update line_cases set detail = $2, created_at = $3, ai = '{"pending":true}'::jsonb where id = $1`, [id, cs.detail, at(c.t)]);   // กันงานเบื้องหลังวิเคราะห์/ปิดงานก่อนสคริปต์ทำเสร็จ
  if (tid) {
    await q("update tickets set customer_id = $2, site_id = null where id = $1", [tid, c.cust]);
    await q("update line_cases set customer_id = $2 where id = $1", [id, c.cust]);
    await q('update comments set at = $2 where ticket_id = $1', [tid, at(c.t)]);
    await q('update ticket_history set at = $2 where ticket_id = $1', [tid, at(c.t)]);
    for (let i = 1; i < c.msgs.length; i++) await q("insert into comments (ticket_id, by_user, vis, text, at) values ($1,$2,'public',$3,$4)", [tid, BOT, c.msgs[i], at(c.t, i)]);
    await q("insert into comments (ticket_id, by_user, vis, text, at) values ($1,$2,'internal',$3,$4)", [tid, BOT, teamNote(c.team, c.note), at(c.t, c.msgs.length)]);
    await q('insert into line_chat_links (line_id, url, updated_by) values ($1,$2,$3) on conflict (line_id) do update set url = excluded.url', [c.room, BASE + c.room, BOT]);
  }
  out.push({ c, id, tid });
}
// T-1043: ข้อความหลัง 08:29 + ข้อความทีม + ลิงก์ห้อง
{
  const lc = (await q('select id, line_user_id, detail from line_cases where ticket_id = $1', [T1043.ticket]))[0];
  if (!(await q("select 1 from comments where ticket_id = $1 and text like 'ข้อความที่ทีมงานตอบใน LINE%'", [T1043.ticket])).length) {
    for (let i = 0; i < T1043.more.length; i++) await q("insert into comments (ticket_id, by_user, vis, text, at) values ($1,$2,'public',$3,$4)", [T1043.ticket, BOT, T1043.more[i], at('08:30', i * 3)]);
    await q("update line_cases set detail = left(coalesce(detail,'') || E'\\n' || $2, 4000) where id = $1", [lc.id, T1043.more.join('\n')]);
    await q("insert into comments (ticket_id, by_user, vis, text, at) values ($1,$2,'internal',$3,$4)", [T1043.ticket, BOT, teamNote(T1043.team, T1043.note) + '\n(ข้อความหลัง 08:29 นำเข้าจากหน้าแชท OA · เวลาโดยประมาณ)', at('08:31', 30)]);
  }
  await q('insert into line_chat_links (line_id, url, updated_by) values ($1,$2,$3) on conflict (line_id) do update set url = excluded.url', [lc.line_user_id, BASE + T1043.room, BOT]);
  out.push({ c: { name: 'Mon.crppk - Woothi', team: T1043.team, msgs: T1043.more, done: true, note: T1043.note }, id: lc.id, tid: T1043.ticket, existing: true });
}
{ const lc = (await q('select line_user_id from line_cases where ticket_id = $1', [T1035.ticket]))[0];
  await q('insert into line_chat_links (line_id, url, updated_by) values ($1,$2,$3) on conflict (line_id) do update set url = excluded.url', [lc.line_user_id, BASE + T1035.room, BOT]); }

// เอไอวิเคราะห์ (บทสนทนาเต็ม: ลูกค้า + ทีมงาน) · สถานะ: จบ = ปิดงาน · ทีมตอบแล้ว = กำลังทำ
for (const o of out) {
  if (typeof o === 'string') { console.log(o); continue; }
  const { c, id, tid } = o;
  const lc = (await q('select detail, subject from line_cases where id = $1', [id]))[0];
  const tr = [...String(lc.detail).split('\n').filter(Boolean).map(x => `ลูกค้า: ${x}`), ...c.team.map(x => `ช่าง: ${x}`)].join('\n');
  const a = await T.aiAnalyze(tr);
  const t = (await q('select subject, status, category, priority from tickets where id = $1', [tid]))[0];
  if (a) {
    await q('update line_cases set ai = $2, ai_at = now(), ai_note = $3 where id = $1', [id, JSON.stringify({ ...a, state: c.done ? 'resolved' : 'open' }), a.summary || null]);
    if (a.title && t.subject === lc.subject) { await q('update tickets set subject = $2 where id = $1', [tid, a.title]); await q('update line_cases set subject = $2 where id = $1', [id, a.title]); }
    if (a.category && t.category === 'other') { await q('update tickets set category = $2 where id = $1', [tid, a.category]); await q('update line_cases set category = $2 where id = $1', [id, a.category]); }
    if (a.priority && !o.existing) { await q('update tickets set priority = $2 where id = $1', [tid, a.priority]); await q('update line_cases set priority = $2 where id = $1', [id, a.priority]); }
  }
  if (c.done) await T.autoClose(tid, `${c.note.replace(/^จบ:\s*/, '')} (นำเข้าจากแชท LINE OA)`);
  else if (['new', 'assigned'].includes(t.status) && c.team.some(x => !x.startsWith('[ตอบอัตโนมัติ'))) {
    await q("update tickets set status = 'in_progress', version = version + 1 where id = $1", [tid]);
    await q("insert into ticket_history (ticket_id, from_status, to_status, by_user, reason, at) values ($1,$2,'in_progress',$3,$4,$5)", [tid, t.status, BOT, 'ทีมงานตอบลูกค้าใน LINE แล้ว (นำเข้าจากหน้าแชท OA) · ยังไม่ระบุช่างผู้รับงาน', at(c.t || '08:30', 1)]);
  }
  const f = (await q('select t.id, t.status, t.subject, t.priority, x.name from tickets t join customers x on x.id = t.customer_id where t.id = $1', [tid]))[0];
  console.log(`${f.id} | ${c.name} | ${f.name} | ${f.status} | ${f.priority} | ${f.subject}`);
}
await inTx(async cx => audit(cx, { id: BOT, name: 'LINE Bot', role: 'admin' }, 'นำเข้าแชท LINE OA วันที่ 16 พ.ย.', `${CHATS.length} ห้อง + อัปเดต T-1043/T-1035`));
await pool.end(); process.exit(0);
