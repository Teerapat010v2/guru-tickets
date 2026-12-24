// API ของ Guru IT Service Desk — ต่อ PostgreSQL (ตารางใน backend/db/schema.sql)
import http from 'node:http';
import { port } from './config.ts';
import { send } from './common/http.ts';
import { bumpRev } from './common/rev.ts';
import { startJobs } from './modules/ma/ma.jobs.ts';
import { systemRoutes } from './modules/system/system.routes.ts';
import { authRoutes } from './modules/auth/auth.routes.ts';
import { lineRoutes } from './modules/line/line.routes.ts';
import { botRoutes } from './modules/line/bot.routes.ts';
import { stateRoutes } from './modules/state/state.routes.ts';
import { ticketRoutes } from './modules/ticket/ticket.routes.ts';
import { maRoutes } from './modules/ma/ma.routes.ts';
import { userRoutes } from './modules/user/user.routes.ts';
import { assetRoutes } from './modules/asset/asset.routes.ts';
import { partnerRoutes } from './modules/partner/partner.routes.ts';
import { customerRoutes } from './modules/customer/customer.routes.ts';
import { photoRoutes } from './modules/photo/photo.routes.ts';
import { notificationRoutes } from './modules/notification/notification.routes.ts';
import { projectRoutes } from './modules/project/project.routes.ts';
import { payReportRoutes } from './modules/payreport/payreport.routes.ts';
import { branchRoutes } from './modules/branch/branch.routes.ts';
import { joinRoutes } from './modules/join/join.routes.ts';
import { helperRoutes } from './modules/helper/helper.routes.ts';
import { mailRoutes } from './modules/mail/mail.routes.ts';
import { trashRoutes } from './modules/trash/trash.routes.ts';
import { dmRoutes } from './modules/dm/dm.routes.ts';
import { expenseRoutes } from './modules/expense/expense.routes.ts';
import { toolRoutes } from './modules/tools/tools.routes.ts';
import { auditRoutes } from './modules/audit/audit.routes.ts';
import { pushRoutes } from './modules/push/push.routes.ts';
import { overtimeRoutes } from './modules/overtime/overtime.routes.ts';

// ลำดับไม่มีผล: แต่ละบล็อกจับคู่ method + path ของตัวเอง ไม่ซ้อนกัน
const routes = [systemRoutes, authRoutes, lineRoutes, botRoutes, stateRoutes, ticketRoutes, maRoutes, userRoutes, assetRoutes, partnerRoutes, customerRoutes, photoRoutes, notificationRoutes, projectRoutes, payReportRoutes, branchRoutes, joinRoutes, helperRoutes, mailRoutes, pushRoutes, trashRoutes, dmRoutes, expenseRoutes, overtimeRoutes, toolRoutes, auditRoutes];

http.createServer(async (req, res) => {
  if (req.method === 'POST') res.on('finish', () => { if (res.statusCode < 300) bumpRev(); });
  try {
    for (const route of routes) if (await route(req, res)) return;
    send(res, 404, { error: 'not_found' });
  } catch (err) {
    console.error(err.message);
    if (res.headersSent) return res.destroy();   // ส่งหัวไปแล้ว ตอบซ้ำไม่ได้ (ตอบซ้ำ = โปรเซสล่ม)
    // คอลัมน์/ตารางหาย = ยังไม่ได้รัน migration — บอกให้ชัดแทนข้อความทั่วไป
    if (err.code === '42703' || err.code === '42P01') return send(res, 503, { error: 'migration_needed' });
    send(res, 500, { error: 'server' });
  }
// API_HOST=127.0.0.1 บนเซิร์ฟเวอร์ที่มี proxy อยู่หน้า (ไม่ให้ต่อตรงเข้า API ได้จากเครื่องอื่น) · ไม่ตั้ง = ฟังทุกที่อยู่เหมือนเดิม (Docker/Render)
}).listen(port, process.env.API_HOST || undefined, () => console.log(`backend: http://${process.env.API_HOST || 'localhost'}:${port}`));
startJobs();
