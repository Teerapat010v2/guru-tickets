import type http from 'node:http';
import { randomInt } from 'node:crypto';
import { lineEnabled, validSignature } from './line.ts';
import { pool } from '../../database/pool.ts';
import { send } from '../../common/http.ts';
import { currentUser } from '../../common/session.ts';
import { lineCodes, handleLineEvent } from './line.service.ts';

export async function lineRoutes(req: http.IncomingMessage, res: http.ServerResponse): Promise<boolean> {
  // LINE webhook: ผู้ใช้พิมพ์รหัส 6 หลักจากหน้า "แก้ไขข้อมูลของฉัน" ในแชท LINE OA → ผูก LINE กับบัญชีนั้น
  if (req.method === 'POST' && req.url === '/api/line/webhook') {
    const chunks = []; let size = 0;
    for await (const c of req) { size += c.length; if (size > 100_000) return send(res, 413, { error: 'too_large' }); chunks.push(c); }
    const raw = Buffer.concat(chunks);
    if (!validSignature(raw, req.headers['x-line-signature'])) return send(res, 401, { error: 'bad_signature' });
    let events = []; try { events = JSON.parse(raw.toString()).events ?? []; } catch { /* ไม่ใช่ JSON = ไม่มีเหตุการณ์ */ }
    for (const ev of events) await handleLineEvent(ev).catch(err => console.error('line:', err.message));
    return send(res, 200, {});
  }
  // ผูก/เลิกผูก LINE ของตัวเอง
  if (req.method === 'POST' && req.url === '/api/line/link') {
    const me = await currentUser(req);
    if (!me) return send(res, 401, { error: 'not_signed_in' });
    if (!lineEnabled()) return send(res, 503, { error: 'line_not_configured' });
    for (const [k, v] of lineCodes) if (v.uid === me.id || Date.now() - v.at > 600000) lineCodes.delete(k);
    let code; do { code = String(randomInt(100000, 1000000)); } while (lineCodes.has(code));
    lineCodes.set(code, { uid: me.id, at: Date.now() });
    return send(res, 200, { code, oa: process.env.LINE_OA_ID || '' });
  }
  if (req.method === 'POST' && req.url === '/api/line/unlink') {
    const me = await currentUser(req);
    if (!me) return send(res, 401, { error: 'not_signed_in' });
    await pool.query('update users set line_user_id = null where id = $1', [me.id]);
    return send(res, 200, { ok: true });
  }
  return false;
}
