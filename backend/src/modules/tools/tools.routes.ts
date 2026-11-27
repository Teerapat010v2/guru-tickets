import type http from 'node:http';
import { randomBytes } from 'node:crypto';
import { isManager, isStaff } from '../../common/rules.ts';
import { audit, pool } from '../../database/pool.ts';
import { send, readJson } from '../../common/http.ts';
import { currentUser } from '../../common/session.ts';
import { schemaHas } from '../../common/schema.ts';

// เครื่องมือของทีมงาน (หน้า "ฉัน"): ลิงก์หรือไฟล์ ≤ 50 MB
//   GET /api/tools · POST /api/tools · POST /api/tools/:id/delete · GET /api/tools/:id/file
//   scope 'team' = ส่วนกลาง: ทีมงานทุกคนเห็น หัวหน้าทีม/ผู้ดูแลเพิ่ม-ลบ · scope 'user' = ส่วนตัว: เห็นและลบได้เฉพาะเจ้าของ
export const TOOL_MAX_BYTES = 50 * 1024 * 1024;   // ไฟล์ละไม่เกิน 50 MB (เดิม 5 MB)
const MAX_PER_USER = 500;   // ต่อคน (เดิม 100 — เพิ่มไฟล์ได้ครั้งละหลายไฟล์แล้ว)
const DATA_URL = /^data:([\w.+-]+\/[\w.+-]+)?;base64,([A-Za-z0-9+/=]+)$/;

export async function toolRoutes(req: http.IncomingMessage, res: http.ServerResponse): Promise<boolean> {
  const m = req.url.match(/^\/api\/tools(?:\/(T[0-9a-f]{10})\/(delete|file))?$/);
  if (!m) return false;
  const isList = req.method === 'GET' && !m[1], isFile = req.method === 'GET' && m[2] === 'file', isPost = req.method === 'POST' && (!m[1] || m[2] === 'delete');
  if (!isList && !isFile && !isPost) return false;
  const me = await currentUser(req);
  if (!me) return send(res, 401, { error: 'not_signed_in' });
  if (!isStaff(me)) return send(res, 403, { error: 'forbidden' });
  if (!(await schemaHas('tools', 'id'))) return send(res, 400, { error: 'migration_needed' });

  if (isList) {
    const { rows } = await pool.query(`select id, scope, owner_id, title, url, file_name, file_type, file_size, created_at from tools
      where scope = 'team' or owner_id = $1 order by scope desc, created_at desc`, [me.id]);
    return send(res, 200, { tools: rows.map(r => ({ id: r.id, scope: r.scope, owner: r.owner_id, title: r.title, url: r.url, fileName: r.file_name, fileType: r.file_type, fileSize: r.file_size, at: r.created_at })) });
  }

  if (!m[1]) {   // เพิ่ม
    const b = await readJson(req, Math.ceil(TOOL_MAX_BYTES * 4 / 3) + 200_000), scope = b.scope === 'team' ? 'team' : 'user';
    if (scope === 'team' && !isManager(me)) return send(res, 403, { error: 'forbidden' });
    const title = String(b.title ?? '').trim().slice(0, 100);
    if (!title) return send(res, 400, { error: 'invalid_name' });
    let url: string | null = null, fileName: string | null = null, fileType: string | null = null, fileSize: number | null = null, fileData: string | null = null;
    if (b.file) {
      const f = b.file, d = DATA_URL.exec(String(f.data ?? ''));
      if (!d) return send(res, 400, { error: 'invalid_file' });
      const size = Math.floor(d[2].length * 3 / 4) - (d[2].endsWith('==') ? 2 : d[2].endsWith('=') ? 1 : 0);
      if (size > TOOL_MAX_BYTES || size <= 0) return send(res, 400, { error: 'file_too_large' });
      fileName = String(f.name ?? 'file').replace(/[\/\r\n"]/g, '_').trim().slice(0, 120) || 'file';
      fileType = (d[1] || 'application/octet-stream').slice(0, 100); fileSize = size; fileData = String(f.data);
    } else {
      url = String(b.url ?? '').trim().slice(0, 1000);
      if (!/^https?:\/\/[^\s]+$/i.test(url)) return send(res, 400, { error: 'invalid_url' });   // รับเฉพาะลิงก์ http/https
    }
    if ((await pool.query('select count(*)::int as n from tools where owner_id = $1', [me.id])).rows[0].n >= MAX_PER_USER) return send(res, 400, { error: 'too_many' });
    const id = `T${randomBytes(5).toString('hex')}`;
    await pool.query('insert into tools (id, scope, owner_id, title, url, file_name, file_type, file_size, file_data) values ($1, $2, $3, $4, $5, $6, $7, $8, $9)', [id, scope, me.id, title, url, fileName, fileType, fileSize, fileData]);
    await audit(pool, me, scope === 'team' ? 'เพิ่มเครื่องมือส่วนกลาง' : 'เพิ่มเครื่องมือส่วนตัว', `${id} · ${title}`);
    return send(res, 200, { id });
  }

  const { rows: [x] } = await pool.query('select id, scope, owner_id, title, file_type, file_name, file_data from tools where id = $1', [m[1]]);
  if (!x || (x.scope === 'user' && x.owner_id !== me.id)) return send(res, 404, { error: 'not_found' });   // ของส่วนตัวคนอื่นไม่เปิดเผยว่ามีอยู่
  if (isFile) {
    if (!x.file_data) return send(res, 404, { error: 'not_found' });
    const d = DATA_URL.exec(x.file_data);
    if (!d) return send(res, 404, { error: 'not_found' });
    res.writeHead(200, { 'content-type': x.file_type || 'application/octet-stream', 'content-disposition': `attachment; filename*=UTF-8''${encodeURIComponent(x.file_name || 'file')}`, 'x-content-type-options': 'nosniff', 'cache-control': 'private, no-store' });
    res.end(Buffer.from(d[2], 'base64'));
    return true;
  }
  // ลบ: ส่วนตัว = เจ้าของ · ส่วนกลาง = หัวหน้าทีม/ผู้ดูแล
  if (!(x.scope === 'user' ? x.owner_id === me.id : isManager(me))) return send(res, 403, { error: 'forbidden' });
  await pool.query('delete from tools where id = $1', [x.id]);
  await audit(pool, me, x.scope === 'team' ? 'ลบเครื่องมือส่วนกลาง' : 'ลบเครื่องมือส่วนตัว', `${x.id} · ${x.title}`);
  return send(res, 200, { ok: true });
}
