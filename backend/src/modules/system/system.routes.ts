import type http from 'node:http';
import { pool } from '../../database/pool.ts';
import { send } from '../../common/http.ts';
import { currentUser } from '../../common/session.ts';
import { getRev } from '../../common/rev.ts';

export async function systemRoutes(req: http.IncomingMessage, res: http.ServerResponse): Promise<boolean> {
  if (req.method === 'GET' && req.url === '/api/health') {
    await pool.query('select 1');
    return send(res, 200, { ok: true });
  }
  if (req.method === 'GET' && req.url === '/api/rev') {
    return (await currentUser(req)) ? send(res, 200, { rev: getRev() }) : send(res, 401, { error: 'not_signed_in' });
  }
  return false;
}
