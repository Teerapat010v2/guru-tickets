# Guru IT Service Desk — คู่มือสำหรับคน/AI ที่เข้ามาแก้โค้ด

ระบบแจ้งปัญหาไอที (ลูกค้า ช่าง หัวหน้าทีม ผู้ดูแล) · ข้อความที่ผู้ใช้เห็นเป็นภาษาไทยเสมอ (มีแปลอังกฤษใน `frontend/src/web/i18n.ts`)

## ใครใช้อะไร

- ช่างและลูกค้า: **มือถือเป็นหลัก** · หัวหน้าทีมและผู้ดูแล: **คอมเป็นหลัก** — ตรวจทั้งสองขนาดจอก่อนส่งงานทุกครั้ง
- อย่าเปลี่ยนหน้าตา/หน้าจอเดิมที่ผู้ใช้ทำไว้ ถ้าไม่ได้ถูกขอ

## โครงสร้าง

- `backend/src/server.ts` เป็นแค่ตัวส่งต่อ · เส้นทางจริงอยู่ที่ `backend/src/modules/<โมดูล>/*.routes.ts` (ฟังก์ชันคืน `true` เมื่อตอบแล้ว, `false` เมื่อไม่ใช่เส้นทางของตัวเอง)
- ของใช้ร่วมอยู่ `backend/src/common/` · ฐานข้อมูล `backend/src/database/pool.ts` · ค่าคงที่ `backend/src/config.ts`
- สิทธิ์ตรวจที่ server ทุกครั้งใน `common/rules.ts` — `frontend/src/web/permissions.ts` มีไว้ซ่อนปุ่มเท่านั้น
- กฎเอไอตอบ LINE ทั้งหมดอยู่ `backend/src/modules/line/line.ai.ts` (ตาราง `AI_RULES` ไล่บนลงล่าง · คำสั่งโมเดล `draftPrompt`) · ตัวส่งคือ `autoReply` ใน `bot.routes.ts` · แก้กฎแล้วลองด้วย `npm run ai:play` · เรื่องเงิน = เงียบเสมอ
- หน้าเว็บคือสคริปต์ global ใน `frontend/src/web/*.ts` คอมไพล์เป็น `frontend/public/js` (ไม่ขึ้น git) แล้วโหลดจาก `public/index.html`
- หน้าจอแยกตามเรื่องใน `frontend/src/web/app/` (เช่น `ticket.ts` รายละเอียดงาน · `line.ts` แท็บ LINE/ตั้งค่าเอไอ · `pay.ts` ยอดเงิน · `inventory.ts` อุปกรณ์) · `app.ts` = วาดหน้า + เริ่มระบบ โหลดท้ายสุด
  - แก้เรื่องไหนให้เปิดเฉพาะไฟล์นั้น · ทุกไฟล์ใช้ชื่อร่วมกัน (global): **ห้ามตั้งชื่อซ้ำ** (`npm run typecheck` จับให้)
  - ลำดับโหลดตาม `<script>` ใน `index.html` · โค้ดที่รันทันทีตอนโหลด (นอกฟังก์ชัน) เรียกได้เฉพาะของไฟล์ที่โหลดก่อน · ไฟล์ใหม่ต้องเพิ่ม `<script>` ก่อน `js/app.js`

## คำสั่ง (รันที่รากโปรเจค)

```
npm run typecheck   # ต้องผ่านทั้ง backend และ frontend ก่อน commit
npm test            # ทดสอบ backend
npm run build       # คอมไพล์หน้าเว็บ + next build
node tools/ui-test/run.mjs save base     # ก่อนแก้หน้าเว็บ: เก็บหน้าจอทุกบทบาท × มือถือ/คอม (ข้อมูลปลอม ไม่ต่อฐานข้อมูล)
node tools/ui-test/run.mjs compare base  # หลังบิลด์: เทียบ + หา error (แก้แค่จัดโค้ด ต้องไม่ต่างเลย)
```

รันเครื่องนี้: `start.cmd [เว็บ] [api]` / `stop.cmd` / `migrate.cmd` / `dev-all.cmd` (เครื่องนี้พอร์ต 3000/4000 มักถูกโปรเจกต์อื่นใช้ → `start.cmd 3100 4100`) · backend `node --env-file=.env src/server.ts` ในโฟลเดอร์ `backend` · เว็บ `npx next start -p 3000` ในโฟลเดอร์ `frontend`

## กฎที่ต้องจำ

- เปลี่ยนไฟล์ใน `frontend/public` หรือ `src/web` แล้ว เลข `?v=` ใน `index.html` ต้องเปลี่ยน (`node tools/stamp-version.mjs`; ถ้าอยู่นาทีเดียวกันให้เพิ่มเลขเอง) ไม่งั้นเบราว์เซอร์ใช้ไฟล์เก่า
- migration อยู่ `backend/db/migrations` รันด้วยผู้ใช้ `postgres` (ผู้ใช้ของแอป `guru_app` แก้โครงสร้างไม่ได้) ผ่าน `backend/db/migrations/run-all-pending.sql` · ก่อนคำสั่งที่ลบข้อมูลต้องสำรองก่อน (`backups/`)
- เส้นทางใหม่: ใส่ในโมดูลที่เกี่ยวข้อง (หรือสร้าง `modules/<ชื่อ>/<ชื่อ>.routes.ts` แล้วเพิ่มใน `routes` ของ `server.ts`) · ตรวจสิทธิ์ด้วย `currentUser` + ฟังก์ชันใน `rules.ts`
- ความลับ (`backend/.env`, `infrastructure/.env`, รหัสผ่านบัญชีทดสอบ) ห้ามใส่ใน git และห้ามพิมพ์ลงแชท
- commit ในเครื่องได้ แต่ **ห้าม `git push` ถ้าผู้ใช้ไม่ได้สั่ง**
