# Guru IT Service Desk — คู่มือสำหรับคน/AI ที่เข้ามาแก้โค้ด

ระบบแจ้งปัญหาไอที (ลูกค้า ช่าง หัวหน้าทีม ผู้ดูแล) · ข้อความที่ผู้ใช้เห็นเป็นภาษาไทยเสมอ (มีแปลอังกฤษใน `frontend/src/web/i18n.ts`)

## ใครใช้อะไร

- ช่างและลูกค้า: **มือถือเป็นหลัก** · หัวหน้าทีมและผู้ดูแล: **คอมเป็นหลัก** — ตรวจทั้งสองขนาดจอก่อนส่งงานทุกครั้ง
- อย่าเปลี่ยนหน้าตา/หน้าจอเดิมที่ผู้ใช้ทำไว้ ถ้าไม่ได้ถูกขอ

## โครงสร้าง

- `backend/src/server.ts` เป็นแค่ตัวส่งต่อ · เส้นทางจริงอยู่ที่ `backend/src/modules/<โมดูล>/*.routes.ts` (ฟังก์ชันคืน `true` เมื่อตอบแล้ว, `false` เมื่อไม่ใช่เส้นทางของตัวเอง)
- ของใช้ร่วมอยู่ `backend/src/common/` · ฐานข้อมูล `backend/src/database/pool.ts` · ค่าคงที่ `backend/src/config.ts`
- สิทธิ์ตรวจที่ server ทุกครั้งใน `common/rules.ts` — `frontend/src/web/permissions.ts` มีไว้ซ่อนปุ่มเท่านั้น
- หน้าเว็บคือสคริปต์ global ใน `frontend/src/web/*.ts` คอมไพล์เป็น `frontend/public/js` (ไม่ขึ้น git) แล้วโหลดจาก `public/index.html`

## คำสั่ง (รันที่รากโปรเจค)

```
npm run typecheck   # ต้องผ่านทั้ง backend และ frontend ก่อน commit
npm test            # ทดสอบ backend
npm run build       # คอมไพล์หน้าเว็บ + next build
```

รันเครื่องนี้: `start.cmd [เว็บ] [api]` / `stop.cmd` / `migrate.cmd` / `dev-all.cmd` (เครื่องนี้พอร์ต 3000/4000 มักถูกโปรเจกต์อื่นใช้ → `start.cmd 3100 4100`) · backend `node --env-file=.env src/server.ts` ในโฟลเดอร์ `backend` · เว็บ `npx next start -p 3000` ในโฟลเดอร์ `frontend`

## กฎที่ต้องจำ

- เปลี่ยนไฟล์ใน `frontend/public` หรือ `src/web` แล้ว เลข `?v=` ใน `index.html` ต้องเปลี่ยน (`node tools/stamp-version.mjs`; ถ้าอยู่นาทีเดียวกันให้เพิ่มเลขเอง) ไม่งั้นเบราว์เซอร์ใช้ไฟล์เก่า
- migration อยู่ `backend/db/migrations` รันด้วยผู้ใช้ `postgres` (ผู้ใช้ของแอป `guru_app` แก้โครงสร้างไม่ได้) ผ่าน `backend/db/migrations/run-all-pending.sql` · ก่อนคำสั่งที่ลบข้อมูลต้องสำรองก่อน (`backups/`)
- เส้นทางใหม่: ใส่ในโมดูลที่เกี่ยวข้อง (หรือสร้าง `modules/<ชื่อ>/<ชื่อ>.routes.ts` แล้วเพิ่มใน `routes` ของ `server.ts`) · ตรวจสิทธิ์ด้วย `currentUser` + ฟังก์ชันใน `rules.ts`
- ความลับ (`backend/.env`, `infrastructure/.env`, รหัสผ่านบัญชีทดสอบ) ห้ามใส่ใน git และห้ามพิมพ์ลงแชท
- commit ในเครื่องได้ แต่ **ห้าม `git push` ถ้าผู้ใช้ไม่ได้สั่ง**
