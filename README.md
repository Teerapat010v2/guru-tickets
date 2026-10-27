# Guru IT Service Desk

ระบบแจ้งปัญหาไอที ติดตามงาน และเซ็นรับงาน ของ Guru IT Solution

## โครงสร้างโปรเจค

```
guru-service-desk/
├── frontend/         หน้าเว็บ เปิดด้วย Next.js พอร์ต 3000 — ดู frontend/README.md
│   ├── src/web/      สคริปต์หน้าเว็บ (TypeScript) → คอมไพล์เป็น public/js
│   └── public/       index.html, css, img (ไฟล์ที่เบราว์เซอร์โหลดตรง)
├── backend/          API ต่อ PostgreSQL (Node.js + TypeScript) พอร์ต 4000 — ดู backend/README.md
│   ├── src/          server.ts · config.ts · database/ · common/ · modules/<โมดูล>/ (routes, service, test)
│   ├── scripts/      สคริปต์ดูแลระบบ (สร้างผู้ใช้ ตั้งรหัสผ่าน ข้อมูลตัวอย่าง)
│   └── db/           schema.sql และ migrations
├── infrastructure/   docker-compose.yml และ .env.example สำหรับรันทั้งระบบด้วย Docker
├── docs/             ตัวอย่างรายงาน
├── tools/            สคริปต์ช่วย (stamp-version.mjs, autosave.sh)
├── AGENTS.md         กติกาและคำสั่งสำหรับคน/AI ที่เข้ามาแก้โค้ด
├── TODO.md           สิ่งที่ยังไม่ได้ทำ
└── package.json      คำสั่งรวมของทั้งโปรเจค (npm run ...)
```

ภาษาที่ใช้: TypeScript ทั้งหมด · backend รันไฟล์ .ts ตรง ๆ ด้วย Node 22.18 ขึ้นไป (ไม่ต้อง build) · หน้าเว็บคอมไพล์ด้วย tsc ก่อนรัน

คำสั่งรวม (รันที่รากโปรเจค):

| คำสั่ง | ทำอะไร |
|---|---|
| `npm run install:all` | ติดตั้งแพ็กเกจ backend และ frontend |
| `npm run typecheck` | ตรวจชนิดข้อมูลทั้งสองฝั่ง |
| `npm test` | ทดสอบ backend |
| `npm run build` | คอมไพล์สคริปต์หน้าเว็บ + build Next.js |
| `npm run docker:up` / `docker:down` / `docker:logs` | รัน/หยุด/ดูล็อกด้วย Docker (ต้องมี `infrastructure/.env` ก่อน) |

หน้าเว็บคือแอปเดิม (หน้าตาเดิมทุกหน้า) ที่ย้ายข้อมูลจาก localStorage มาใช้ฐานข้อมูลจริงผ่าน backend แล้ว — ดูส่วนที่ยังเก็บในเครื่องได้ใน frontend/README.md

## รันบนเครื่องนี้

1. ฐานข้อมูล: PostgreSQL 18 พอร์ต 5434 (บริการ Windows เปิดเองตอนเปิดเครื่อง) ตั้งค่าครั้งแรกตาม `backend/README.md`
2. backend: `npm run backend` (หรือในโฟลเดอร์ `backend` รัน `npm start`)
3. frontend: `npm run build` แล้ว `npm run web`
4. เปิด http://localhost:3000

## รันด้วย Docker

คัดลอก `infrastructure/.env.example` เป็น `infrastructure/.env` กรอกค่า (อย่างน้อย `DB_PASSWORD`) แล้วรัน `npm run docker:up` และเปิด http://localhost:3000

## ความปลอดภัย

- รหัสผ่านฐานข้อมูล `backend/.env` และ `infrastructure/.env` ไม่ถูกเก็บใน git
- ระบบยังไม่มี HTTPS ต้องเพิ่มก่อนเปิดใช้งานนอกเครื่องนี้ (มีล็อกการใส่รหัสผิดแล้ว แต่เก็บในหน่วยความจำ)

## เริ่ม/หยุดระบบด้วยคลิกเดียว (Windows)

- `start.cmd [พอร์ตเว็บ] [พอร์ตหลังบ้าน]` — ติดตั้ง/build ให้ เปิดหลังบ้าน (ปกติ 4000) และหน้าเว็บ (ปกติ 3000) แล้วเปิดเบราว์เซอร์ให้เอง · **ไม่ฆ่าโปรแกรมอื่น**: ถ้าพอร์ตถูกใช้อยู่จะบอกว่าใครใช้แล้วหยุด เช่น `start.cmd 3100 4100` (หรือตั้ง `GURU_WEB_PORT` / `GURU_API_PORT`) · ล็อกอยู่ที่ `.run\`
- `stop.cmd` — หยุดเฉพาะที่ `start.cmd` เปิดไว้
- `migrate.cmd` — รัน migration ค้างทั้งหมด (002–014) ถามรหัสผ่าน `postgres` รันซ้ำได้ปลอดภัย (ผู้ใช้ของแอป `guru_app` แก้โครงสร้างตารางไม่ได้)
- `dev-all.cmd [พอร์ตเว็บ] [พอร์ตหลังบ้าน]` — คำสั่งเดียว: migration ทั้งหมด แล้วเปิดทั้งระบบ ไว้ทดสอบ
- ต้องมี PostgreSQL รันอยู่ และไฟล์ `backend\.env` กรอกครบ (ดู `backend/README.md`)
- เปิดออกอินเทอร์เน็ตผ่าน HTTPS: ตั้ง `COOKIE_SECURE=1` และ `APP_URL` ใน `backend\.env` และตั้ง `COOKIE_SECURE=1` ก่อน build เว็บ (เพื่อให้ส่ง HSTS) · ล็อกการใส่รหัสผิดนับตาม IP+อีเมล, IP, และอีเมล (เก็บในหน่วยความจำ)
