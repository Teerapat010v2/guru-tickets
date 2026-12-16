import type http from 'node:http';
import { isStaff } from '../../common/rules.ts';
import { pool } from '../../database/pool.ts';
import { send, readJson, PHOTO_BODY } from '../../common/http.ts';
import { currentUser } from '../../common/session.ts';
import { schemaHas } from '../../common/schema.ts';
import { notify } from '../notification/notification.service.ts';
import { parsePhotos, savePhotos, validAudio, validFile, fileName } from '../photo/photo.service.ts';

// แชทส่วนตัวระหว่างทีมงาน (หัวหน้าทีม/ผู้ดูแล/ช่าง) ไม่เกี่ยวกับงาน — ลูกค้าใช้แชทในงานเหมือนเดิม
// GET /api/dm = รายการคนที่คุยด้วย + ข้อความที่ยังไม่อ่าน · GET /api/dm/:id = ข้อความกับคนนั้น (และทำเครื่องหมายว่าอ่านแล้ว) · POST /api/dm {to, text} = ส่ง
export async function dmRoutes(req: http.IncomingMessage, res: http.ServerResponse): Promise<boolean> {
  const m = req.url.match(/^\/api\/dm(?:\/([\w-]{1,40}))?$/);
  if (!m || !['GET', 'POST'].includes(req.method) || (req.method === 'POST' && m[1] && m[1] !== 'unsend')) return false;
  const me = await currentUser(req);
  if (!me) return send(res, 401, { error: 'not_signed_in' });
  if (!isStaff(me)) return send(res, 403, { error: 'forbidden' });
  if (!(await schemaHas('dm_messages', 'text'))) return send(res, 400, { error: 'migration_needed' });
  if (req.method === 'POST' && m[1] === 'unsend') {   // ยกเลิกการส่ง: ลบข้อความของตัวเองออกจากแชททั้งสองฝั่ง (รวมไฟล์รูป/เสียงที่แนบ) · ของคนอื่นลบไม่ได้
    const mid = String((await readJson(req)).id ?? '');
    if (!/^\d{1,18}$/.test(mid)) return send(res, 400, { error: 'invalid_id' });
    const { rows: [gone] } = await pool.query('delete from dm_messages where id = $1 and from_user = $2 returning text', [mid, me.id]);
    if (!gone) return send(res, 404, { error: 'not_found' });
    const ref = /^\[\[(?:img|aud|file):(dm:[maf]:[0-9a-f]{12})/.exec(gone.text);
    if (ref) await pool.query('delete from photos where id = $1', [ref[1]]);
    return send(res, 200, { ok: true });
  }
  if (req.method === 'POST') {
    const b = await readJson(req, PHOTO_BODY);
    let text = String(b.text ?? '').trim(), preview = text;
    const { rows: [to] } = await pool.query("select id from users where id = $1 and role <> 'customer' and removed = false and id <> $2", [String(b.to ?? ''), me.id]);
    if (b.image != null || b.audio != null || b.file != null) {
      // รูป/เสียง: เก็บไฟล์ในตาราง photos (เจ้าของ "dm") แล้วบันทึกข้อความเป็นตัวอ้างอิง [[img:รหัส]] / [[aud:รหัส]]
      if (!to) return send(res, 400, { error: 'invalid_recipient' });
      if (b.file != null) {
        if (!validFile(b.file)) return send(res, 400, { error: 'invalid_file' });
        const name = fileName(b.name), [id] = await savePhotos(pool, 'dm', 'f', [b.file]); text = `[[file:${id}:${name}]]`; preview = `📎 ${name}`;
      } else if (b.image != null) {
        if (!parsePhotos([b.image], 1)) return send(res, 400, { error: 'invalid_image' });
        const [id] = await savePhotos(pool, 'dm', 'm', [b.image]); text = `[[img:${id}]]`; preview = '📷 ส่งรูปภาพ';
      } else {
        if (!validAudio(b.audio)) return send(res, 400, { error: 'invalid_audio' });
        const [id] = await savePhotos(pool, 'dm', 'a', [b.audio]); text = `[[aud:${id}]]`; preview = '🎤 ส่งข้อความเสียง';
      }
    }
    if (!text || text.length > 2000) return send(res, 400, { error: 'invalid_text' });
    if (!to) return send(res, 400, { error: 'invalid_recipient' });
    await pool.query('insert into dm_messages (from_user, to_user, text) values ($1, $2, $3)', [me.id, to.id, text]);
    await notify(pool, [to.id], `ข้อความใหม่ · ${me.name}`, preview, null, `dm:${me.id}`, `/?dm=${encodeURIComponent(me.id)}`);
    return send(res, 200, { ok: true });
  }
  if (m[1]) {
    const { rows } = await pool.query(`select id, from_user, text, at, read_at from dm_messages
      where (from_user = $1 and to_user = $2) or (from_user = $2 and to_user = $1) order by at desc, id desc limit 200`, [me.id, m[1]]);
    await pool.query('update dm_messages set read_at = now() where to_user = $1 and from_user = $2 and read_at is null', [me.id, m[1]]);
    return send(res, 200, { messages: rows.reverse().map(r => ({ id: r.id, mine: r.from_user === me.id, text: r.text, at: r.at, read: r.read_at != null })) });
  }
  const { rows } = await pool.query(`select distinct on (peer) peer, text, at, mine,
      (select count(*)::int from dm_messages x where x.to_user = $1 and x.from_user = peer and x.read_at is null) as unread
    from (select case when from_user = $1 then to_user else from_user end as peer, id, text, at, from_user = $1 as mine from dm_messages where from_user = $1 or to_user = $1) t
    order by peer, at desc, id desc`, [me.id]);
  return send(res, 200, { peers: rows.map(r => ({ id: r.peer, text: r.text, at: r.at, mine: r.mine, unread: r.unread })) });
}
