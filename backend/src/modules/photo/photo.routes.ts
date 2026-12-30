import type http from 'node:http';
import { isStaff, isManager, canApproveMembers } from '../../common/rules.ts';
import { pool } from '../../database/pool.ts';
import { send } from '../../common/http.ts';
import { currentUser, visibleTicket } from '../../common/session.ts';
import { PHOTO_ID } from './photo.service.ts';
import { trashedTicket } from '../trash/trash.service.ts';

export async function photoRoutes(req: http.IncomingMessage, res: http.ServerResponse): Promise<boolean> {
  // รูปแนบ: ตรวจสิทธิ์จากเจ้าของรูปทุกครั้ง (ลูกค้าไม่เห็นรูปใน work log และในบันทึกภายใน)
  const photoUrl = req.method === 'GET' && req.url.match(/^\/api\/photos\/([^/?]{1,80})(?:\?name=[^&]{0,300})?$/);
  if (photoUrl) {
    const me = await currentUser(req);
    if (!me) return send(res, 401, { error: 'not_signed_in' });
    const pid = decodeURIComponent(photoUrl[1]);
    const [, owner, kind, n] = PHOTO_ID.exec(pid) ?? [];
    let ok = false;
    if ('tcwr'.includes(kind) && (await visibleTicket(me, owner) || await trashedTicket(me, owner))) {   // งานในถังขยะ: หัวหน้าทีม/ผู้ดูแลเปิดดูรายละเอียดได้
      ok = isStaff(me) || kind === 't' || kind === 'r'
        || (kind === 'c' && (await pool.query("select 1 from comments where id = $1 and ticket_id = $2 and vis = 'public'", [n || '0', owner])).rowCount > 0);
    } else if (kind === 'u') {
      const { rows: [x] } = await pool.query('select role, customer_id from users where id = $1', [owner]);
      ok = !!x && (isStaff(me) || x.role !== 'customer' || x.customer_id === me.customer_id);
    } else if (kind === 'j') {
      const { rows: [x] } = await pool.query('select customer_id from join_requests where id = $1', [owner]);
      ok = !!x && canApproveMembers(me, x.customer_id);
    } else if (kind === 'x') {   // สลิปใบเบิก: เจ้าของใบเบิก หรือหัวหน้าทีม/ผู้ดูแล
      const { rows: [x] } = await pool.query('select user_id from expense_claims where id = $1', [owner]).catch(() => ({ rows: [] }));
      ok = !!x && (x.user_id === me.id || isManager(me));
    } else if ((kind === 'm' || kind === 'a') && owner === 'dm') {   // รูป/เสียงในแชทส่วนตัว: เห็นได้เฉพาะผู้ส่งและผู้รับข้อความนั้น (ทีมงานเท่านั้น)
      ok = isStaff(me) && (await pool.query('select 1 from dm_messages where text = $1 and (from_user = $2 or to_user = $2) limit 1', [`[[${kind === 'm' ? 'img' : 'aud'}:${pid}]]`, me.id])).rowCount > 0;
    } else if (kind === 'f' && owner === 'dm') {   // ไฟล์ในแชทส่วนตัว: เฉพาะผู้ส่งและผู้รับ
      ok = isStaff(me) && (await pool.query("select 1 from dm_messages where starts_with(text, $1) and (from_user = $2 or to_user = $2) limit 1", [`[[file:${pid}:`, me.id])).rowCount > 0;
    } else if ((kind === 'p' || kind === 'd') && n) {
      // หลักฐานขั้นตอน (p) และรูปรายงานประจำวัน (d) ของโปรเจกต์: เห็นได้เท่าที่เห็นโปรเจกต์ (กฎเดียวกับ canSeeProject)
      const { rows: [x] } = await pool.query(`select p.customer_id, p.owner_id, coalesce(to_jsonb(p)->'tech_ids', '[]'::jsonb) ? $3 as in_team from ${kind === 'p' ? 'project_tasks' : 'project_reports'} t join projects p on p.id = t.project_id where t.id = $1 and p.id = $2`, [n, owner, me.id]);
      ok = !!x && (isManager(me) || x.owner_id === me.id || (me.role === 'technician' && x.in_team) || (me.role === 'customer' && x.customer_id === me.customer_id));
    }
    const ph = ok ? (await pool.query('select data from photos where id = $1', [pid])).rows[0] : null;
    if (!ph) return send(res, 404, { error: 'not_found' });
    // รหัสรูปไม่ซ้ำและรูปไม่ถูกแก้ จึงให้เบราว์เซอร์เก็บไว้ได้ (เฉพาะเครื่องนี้)
    if (kind === 'f') {   // ดาวน์โหลดเท่านั้น: ไม่ให้เบราว์เซอร์เปิดเป็นหน้าเว็บ
      const fm = /^data:([\w/+.-]{3,100});base64,/.exec(ph.data), q = String(req.url.split('?name=')[1] ?? ''), nm = decodeURIComponent(q).replace(/[\x00-\x1f"\\/]/g, '_').slice(0, 80) || 'file';
      const fb = Buffer.from(ph.data.slice(ph.data.indexOf(',') + 1), 'base64');
      res.writeHead(200, { 'content-type': fm?.[1] ?? 'application/octet-stream', 'content-disposition': `attachment; filename="file"; filename*=UTF-8''${encodeURIComponent(nm)}`, 'content-length': fb.length, 'cache-control': 'private, max-age=3600', 'x-content-type-options': 'nosniff' });
      res.end(fb); return true;
    }
    const mime = /^data:([\w/+.-]{3,40})[;,]/.exec(ph.data)?.[1] ?? 'image/jpeg', buf = Buffer.from(ph.data.slice(ph.data.indexOf(',') + 1), 'base64');
    if (kind === 'a') {   // เสียง: รองรับ Range เพื่อให้เล่น/เลื่อนตำแหน่งได้บนเบราว์เซอร์ทุกตัว
      const r = /^bytes=(\d*)-(\d*)$/.exec(String(req.headers.range ?? ''));
      const hdr = { 'content-type': mime, 'cache-control': 'private, max-age=3600', 'accept-ranges': 'bytes', 'x-content-type-options': 'nosniff' };
      if (r && (r[1] || r[2])) {
        const start = r[1] ? Math.min(+r[1], buf.length - 1) : Math.max(0, buf.length - +r[2]), end = r[1] && r[2] ? Math.min(+r[2], buf.length - 1) : buf.length - 1;
        res.writeHead(206, { ...hdr, 'content-range': `bytes ${start}-${end}/${buf.length}`, 'content-length': end - start + 1 });
        res.end(buf.subarray(start, end + 1));
      } else { res.writeHead(200, { ...hdr, 'content-length': buf.length }); res.end(buf); }
      return true;
    }
    res.writeHead(200, { 'content-type': mime, 'cache-control': 'private, max-age=3600', 'x-content-type-options': 'nosniff' });
    res.end(buf);
    return true;
  }
  return false;
}
