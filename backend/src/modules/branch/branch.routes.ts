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
  /* ลูกค้าในสาขา (migration 048): POST /api/branches/:id/customers {add?: [customerId], remove?: [customerId]}
     ลูกค้า 1 บริษัทอยู่ได้ 1 สาขา — เพิ่มเข้าสาขานี้ = ย้ายออกจากสาขาเดิม · ลูกค้าในถังขยะเพิ่มไม่ได้ — หัวหน้าทีม/ผู้ดูแลเท่านั้น */
  const mc = req.method === 'POST' && req.url.match(/^\/api\/branches\/(B[0-9a-f]{8})\/customers$/);
  if (mc) {
    const me = await currentUser(req);
    if (!me) return send(res, 401, { error: 'not_signed_in' });
    if (!isManager(me)) return send(res, 403, { error: 'forbidden' });
    if (!(await schemaHas('customers', 'branch_id'))) return send(res, 400, { error: 'migration_needed' });
    const b = await readJson(req, 20_000), bid = mc[1];
    const ids = (v) => [...new Set((Array.isArray(v) ? v : []).map(x => String(x)).filter(x => /^[A-Za-z0-9_-]{1,40}$/.test(x)))].slice(0, 500);
    const add = ids(b.add), remove = ids(b.remove);
    if (!add.length && !remove.length) return send(res, 400, { error: 'invalid_request' });
    const out = await inTx(async c => {
      const { rows: [br] } = await c.query('select name from branches where id = $1', [bid]);
      if (!br) return 'not_found';
      const a = add.length ? await c.query("update customers set branch_id = $1 where id = any($2) and to_jsonb(customers)->>'deleted_at' is null returning name", [bid, add]) : { rows: [] };
      const r = remove.length ? await c.query('update customers set branch_id = null where id = any($2) and branch_id = $1 returning name', [bid, remove]) : { rows: [] };
      if (a.rows.length) await audit(c, me, `เพิ่มลูกค้าเข้าสาขา ${br.name}`, a.rows.map(x => x.name).join(', ').slice(0, 300));
      if (r.rows.length) await audit(c, me, `เอาลูกค้าออกจากสาขา ${br.name}`, r.rows.map(x => x.name).join(', ').slice(0, 300));
      return { ok: true, added: a.rows.length, removed: r.rows.length };
    });
    return typeof out === 'object' ? send(res, 200, out) : send(res, 404, { error: out });
  }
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
