# Guru IT Service Desk

ระบบแจ้งปัญหาไอที ติดตามงาน และเซ็นรับงาน ของ Guru IT Solution

## โครงสร้างโปรเจค

```
guru-service-desk/
├── frontend/      หน้าเว็บ เปิดด้วย Next.js พอร์ต 3000 — ดู frontend/README.md
│   ├── src/web/   สคริปต์หน้าเว็บ (TypeScript) → คอมไพล์เป็น public/js
│   └── public/    index.html, css, img (ไฟล์ที่เบราว์เซอร์โหลดตรง)
├── backend/       API ต่อ PostgreSQL (Node.js + TypeScript) พอร์ต 4000 — ดู backend/README.md
│   ├── src/       server.ts และโมดูล (auth, mail, line, rules, ma-schedule) + test
│   ├── scripts/   สคริปต์ดูแลระบบ (สร้างผู้ใช้ ตั้งรหัสผ่าน ข้อมูลตัวอย่าง)
│   └── db/        schema.sql และ migrations
└── tools/         สคริปต์ช่วย (stamp-version.mjs, autosave.sh)

ภาษาที่ใช้: TypeScript ทั้งหมด · backend รันไฟล์ .ts ตรง ๆ ด้วย Node 22.18 ขึ้นไป (ไม่ต้อง build) · หน้าเว็บคอมไพล์ด้วย tsc ก่อนรัน
ตรวจชนิดข้อมูล: 
pm run typecheck ในแต่ละโฟลเดอร์ (backend และ frontend)
```

หน้าเว็บคือแอปเดิม (หน้าตาเดิมทุกหน้า) ที่ย้ายข้อมูลจาก localStorage มาใช้ฐานข้อมูลจริงผ่าน backend แล้ว — ดูส่วนที่ยังเก็บในเครื่องได้ใน frontend/README.md

## รันบนเครื่องนี้

1. ฐานข้อมูล: PostgreSQL 18 พอร์ต 5434 (บริการ Windows เปิดเองตอนเปิดเครื่อง) ตั้งค่าครั้งแรกตาม `backend/README.md`
2. backend: ในโฟลเดอร์ `backend` รัน `npm start`
3. frontend: ในโฟลเดอร์ `frontend` รัน `npm run build` (คอมไพล์สคริปต์หน้าเว็บ + build Next.js) แล้ว `npm run start`
4. เปิด http://localhost:3000

## ความปลอดภัย

- รหัสผ่านฐานข้อมูลและ `backend/.env` ไม่ถูกเก็บใน git
- ระบบยังไม่มี HTTPS และยังไม่จำกัดการลองรหัสผิด ต้องเพิ่มก่อนเปิดใช้งานนอกเครื่องนี้

## เริ่ม/หยุดระบบด้วยคลิกเดียว (Windows)

- ดับเบิลคลิก `start.cmd` — ปล่อยพอร์ตเดิม ติดตั้ง/build ให้ครั้งแรก เปิดหลังบ้าน (4000) และหน้าเว็บ (3000) แล้วเปิดเบราว์เซอร์ให้เอง
- ดับเบิลคลิก `stop.cmd` — หยุดทั้งสองส่วน
- ต้องมี PostgreSQL รันอยู่ และไฟล์ `backend\.env` กรอกครบ (ดู `backend/README.md`)
