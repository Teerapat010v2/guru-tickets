# ขึ้นระบบทดลอง: Supabase + Render + Vercel

```
ผู้ใช้ → Vercel (หน้าเว็บ Next.js) → Render (API Node) → Supabase (Postgres)
```

เว็บเรียก `/api/...` ที่โดเมน Vercel แล้ว Vercel ส่งต่อไป Render (`BACKEND_URL`) คุกกี้ล็อกอินจึงอยู่โดเมนเดียว ไม่ต้องตั้ง CORS

**กฎ:** ความลับ (รหัสฐานข้อมูล, SMTP, LINE token) กรอกในหน้า Environment ของแต่ละบริการเอง ห้ามใส่ใน git หรือส่งในแชท

## 0. ก่อนเริ่ม
- โค้ดต้องอยู่บน GitHub (repo `GuruITGit/helpdesk`) — Render และ Vercel ดึงโค้ดจากที่นั่น (commit ในเครื่องต้อง push ก่อน)
- ล้างข้อมูลทดสอบ: ฐานข้อมูลใหม่บน Supabase เริ่มว่าง ไม่มีบัญชีทดสอบเดิมติดไป

## 1. Supabase (ฐานข้อมูล)
1. supabase.com → New project ตั้งรหัสฐานข้อมูล (เก็บไว้) เลือกภูมิภาคใกล้ไทย (Singapore)
2. กดปุ่ม **Connect** → แท็บ **Session pooler** (พอร์ต 5432) → คัดลอกลิงก์ แทน `[YOUR-PASSWORD]` ด้วยรหัสจริง
   - ห้ามใช้ Transaction pooler (6543)
3. ในเทอร์มินัลที่โฟลเดอร์ `backend` (PowerShell):
   ```powershell
   $env:ADMIN_DATABASE_URL = 'postgresql://postgres.xxxx:รหัส@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres'
   npm run setup-supabase
   ```
   สคริปต์โหลดตาราง + migration ทั้งหมด สร้างผู้ใช้ `guru_app` (สิทธิ์จำกัด) แล้วพิมพ์ลิงก์ **DATABASE_URL ของแอป** ท้ายสุด → คัดลอกไปใส่ Render (ข้อ 2) แล้วล้างหน้าจอ
4. สร้างผู้ดูแลระบบคนแรก (ใช้ลิงก์ของ `guru_app`):
   ```powershell
   $env:DATABASE_URL = '<ลิงก์ guru_app>'; $env:NAME='ชื่อ'; $env:EMAIL='you@guru-itsolution.com'; $env:PASSWORD='รหัสอย่างน้อย8ตัว'; $env:ROLE='admin'
   node scripts/create-user.ts
   ```

## 2. Render (API)
1. render.com → New → **Blueprint** → เลือก repo → Render อ่าน `render.yaml` (บริการ `guru-api`)
2. กรอกค่าที่ขอ: `DATABASE_URL` (ลิงก์จากข้อ 1.3), `APP_URL` (ใส่หลังได้ลิงก์ Vercel — ข้อ 3), SMTP_* ปล่อยว่างได้ถ้ายังไม่แก้ SMTP
3. Deploy แล้วเปิด `https://guru-api-xxxx.onrender.com/api/health` ต้องตอบ ok
4. แผน `starter` (เสียเงิน ~7 USD/เดือน) รันค้างตลอด · แผน free หลับเมื่อไม่มีคนใช้ ตื่นช้า ~30 วินาที และงานตั้งเวลา (MA/เตือนทุกชั่วโมง) ไม่รันตอนหลับ — ลองเฉยๆ ใช้ได้

## 3. Vercel (หน้าเว็บ)
1. vercel.com → Add New → Project → เลือก repo
2. **Root Directory = `frontend`** (Framework: Next.js)
3. Environment Variables:
   - `BACKEND_URL` = ลิงก์ Render (เช่น `https://guru-api-xxxx.onrender.com` ไม่มี `/` ท้าย)
   - `COOKIE_SECURE` = `1`
4. Deploy → ได้ `https://xxxx.vercel.app`
5. กลับ Render → ใส่ `APP_URL` = ลิงก์ Vercel นี้ → Redeploy

## 4. ทดสอบ
- เปิดลิงก์ Vercel → ล็อกอินผู้ดูแลที่สร้างไว้ → สร้างบริษัท/ช่าง/ลูกค้า → ล็อกอินทีละบทบาท
- สแกน QR ด้วยมือถือ (https แล้ว กล้องใช้ได้)
- ถ้า `/api` ตอบ 502/504: Render ยังหลับ/ยังไม่เสร็จ หรือ `BACKEND_URL` ผิด

## ข้อควรรู้ (ช่วงทดลอง)
- `TRUST_PROXY=1` ทำให้ระบบเชื่อ `x-forwarded-for` เพื่อนับ IP ผู้ใช้ (กันล็อกอินผิดซ้ำ) — คนปลอม header ได้ ใช้จริงควรจำกัดให้รับเฉพาะจาก proxy ที่เชื่อถือ
- ไฟล์/รูปเก็บในฐานข้อมูล ไม่ใช้ดิสก์ของ Render (ดิสก์หายเมื่อรีสตาร์ท) จึงไม่ต้องตั้งที่เก็บไฟล์
- ตัวช่วย Outlook (`guru-outlook://`) เรียกกลับมาที่โดเมนเว็บ หลังเปลี่ยนโดเมนให้ทดสอบ "ฉัน › ตัวช่วย Outlook" อีกครั้ง (ยังไม่ได้ทดสอบบนโดเมนนี้)
- สำรองข้อมูล: Supabase แผนฟรีไม่มีสำรองรายวันอัตโนมัติ — ใช้จริงควรเปิดแผนที่มี backup

## หลังขึ้นระบบแล้ว: สิ่งที่มองไม่เห็นแต่ต้องดูแล

- **อีเมลบน Render แพ็กเกจฟรี:** Render บล็อกพอร์ต SMTP 25/465/587 ของแพ็กเกจฟรี → ตั้ง `SMTP_PORT=2525` (Brevo / Mailgun / SendGrid รองรับ) แล้วตรวจที่ ฉัน → "อีเมลของระบบ" ว่าขึ้นพร้อมส่ง · ผู้ส่ง `MAIL_FROM` ต้องเป็นที่อยู่ที่ยืนยันกับผู้ให้บริการแล้ว
- **เซิร์ฟเวอร์หลับ:** แพ็กเกจฟรีหลับเมื่อไม่มีคนใช้ 15 นาที งานตั้งเวลา (สร้างงาน MA ประจำเดือน, เตือนงานค้าง, ลบถังขยะครบ 30 วัน) จะไม่รันระหว่างหลับ — รันตามหลังทันทีที่ตื่น (15 วินาทีหลังเริ่ม + ทุกชั่วโมง) ถ้าอยากให้ตรงเวลา ให้ตั้งตัวเรียกอัตโนมัติฟรี (เช่น UptimeRobot / cron-job.org) เรียก `https://<ชื่อ>.onrender.com/api/health` ทุก 10 นาที
- **สำรองข้อมูล:** Supabase แพ็กเกจฟรีไม่มีสำรองรายวันให้ดาวน์โหลด → รัน `npm run backup` (ในโฟลเดอร์ backend) เป็นประจำ ได้ไฟล์ JSON ทุกตารางใน `backups/` (ใส่ DATABASE_URL ของ guru_app ในหน้าต่างคำสั่งชั่วคราว ห้ามเก็บลงไฟล์ใน git)
- **ตารางใหม่ใน Supabase:** Supabase เปิด RLS ให้ตารางใหม่อัตโนมัติ — migration ต้องมี `ALTER TABLE … DISABLE ROW LEVEL SECURITY` (ทำไว้แล้วใน 019/020)
- **ใบเบิกค่าเดินทาง (migration 021):** ช่างแนบสลิปค่าน้ำมัน/ทางด่วน/ที่จอดรถที่หน้า "ฉัน" หรือปุ่ม "แนบสลิป" ในหน้างาน · หัวหน้าทีม/ผู้ดูแลอนุมัติที่ สรุปผล → เบี้ยเลี้ยงช่าง · รูปสลิปเก็บในตาราง photos (รหัส `Xรหัสใบเบิก:x:…`) จึงรวมอยู่ในไฟล์สำรอง `npm run backup`
