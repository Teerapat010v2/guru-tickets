import type http from 'node:http';
import { randomBytes } from 'node:crypto';
import { isManager } from '../../common/rules.ts';
import { audit, inTx } from '../../database/pool.ts';
import { send, readJson } from '../../common/http.ts';
import { currentUser } from '../../common/session.ts';
import { schemaHas } from '../../common/schema.ts';

/* สาขา (migration 045): POST /api/branches {name, address?, note?} = เพิ่ม → {id}
   POST /api/branches/:id {name, address?, note?} = แก้ไข · {delete: true} = ลบ (โปรเจกต์ของสาขานี้กลายเป็นไม่ระบุสาขา) — หัวหน้าทีม/ผู้ดูแลเท่านั้น */
export async function branchRoutes(req: http.IncomingMessage, res: http.ServerResponse): Promise<boolean> {
  const m = req.method === 'POST' && req.url.match(/^\/api\/branches(?:\/(B[0-9a-f]{8}))?$/);
  if (!m) return false;
  const me = await currentUser(req);
  if (!me) return send(res, 401, { error: 'not_signed_in' });
  if (!isManager(me)) return send(res, 403, { error: 'forbidden' });
  if (!(await schemaHas('branches', 'name'))) return send(res, 400, { error: 'migration_needed' });
  const b = await readJson(req, 4_000), id = m[1];
  const txt = (v, n) => String(v ?? '').trim().slice(0, n);
  const name = txt(b.name, 100), address = txt(b.address, 300), note = txt(b.note, 300);
  const out = await inTx(async c => {
    if (id && b.delete === true) {
      const { rows: [x] } = await c.query('delete from branches where id = $1 returning name', [id]);
      if (!x) return 'not_found';
      await audit(c, me, 'ลบสาขา', x.name);
      return { ok: true };
    }
    if (!name) return 'invalid_name';
    const dup = await c.query('select 1 from branches where lower(name) = lower($1) and id is distinct from $2', [name, id ?? null]);
    if (dup.rowCount) return 'duplicate_name';
    if (id) {
      const r = await c.query('update branches set name = $2, address = $3, note = $4 where id = $1', [id, name, address, note]);
      if (!r.rowCount) return 'not_found';
      await audit(c, me, 'แก้ไขสาขา', name);
      return { ok: true, id };
    }
    const nid = `B${randomBytes(4).toString('hex')}`;
    await c.query('insert into branches (id, name, address, note) values ($1, $2, $3, $4)', [nid, name, address, note]);
    await audit(c, me, 'เพิ่มสาขา', name);
    return { ok: true, id: nid };
  });
  return typeof out === 'object' ? send(res, 200, out) : send(res, out === 'not_found' ? 404 : 400, { error: out });
}
