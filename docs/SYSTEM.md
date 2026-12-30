# Guru IT Service Desk — เอกสารระบบทั้งหมด (สำหรับ AI/คนที่เข้ามาอ่านต่อ)

เอกสารนี้เขียนให้ AI ตัวอื่นอ่านแล้ว "เข้าใจทั้งระบบ" โดยไม่ต้องถามเจ้าของซ้ำ
อัปเดตล่าสุด: 11 ธ.ค. 2026 (พ.ศ. 2569) · อิงโค้ดที่ commit `7720de8` (ตรงกับที่ขึ้นเว็บจริง) · หัวข้อ 15 = งานช่าง/งานพิเศษ/ยอดเงินช่าง (เพิ่มใหม่) · หัวข้อ 16 = ประวัติการเปลี่ยนแปลงล่าสุด
อ่านคู่กับ `AGENTS.md` (กติกาสั้น ๆ ตอนแก้โค้ด) · `docs/line-*.md` (ออกแบบ LINE รุ่นเก่า บางส่วนล้าสมัย ดูหัวข้อ 9.9)

> **สิ่งที่ห้ามทำเด็ดขาด (สรุปไว้ต้นเอกสาร)**
> 1. ห้ามใส่ความลับ (`backend/.env`, โทเคน, รหัสผ่าน, ที่อยู่อีเมลส่วนตัว) ลง git / แชท / เอกสารนี้
> 2. ห้าม `git push` และห้าม deploy ถ้าเจ้าของไม่ได้สั่ง ("ขึ้นเลย" = deploy; push ต้องสั่งตรง ๆ)
> 3. ห้ามแก้ไฟล์บนเซิร์ฟเวอร์ตรง ๆ — เซิร์ฟเวอร์คือ source of truth ของข้อมูล แต่โค้ดแก้ที่เครื่อง dev แล้ว deploy
> 4. ห้ามเปลี่ยน/ทำให้หน้าจอที่เจ้าของสร้างไว้ "เรียบง่ายขึ้น" ถ้าไม่ได้ถูกขอ (เปลี่ยนเฉพาะชั้นข้อมูล)
> 5. ห้ามทดสอบนัดหมาย/ส่งเมลเข้า Outlook ของเจ้าของ
> 6. ข้อความที่ผู้ใช้เห็นต้องเป็นภาษาไทยเสมอ (มีคำแปลอังกฤษใน `i18n.ts`) และเจ้าของคุยเป็นภาษาไทย

---

## 1. ระบบนี้คืออะไร

ระบบแจ้งปัญหาไอที / ติดตามงาน / เซ็นรับงาน ของบริษัท **Guru IT Solution Co., Ltd.** (ผู้ให้บริการไอที — งาน MA รายเดือน, On-call, โปรเจกต์)
ใช้จริงที่ **https://guru-tickets.com** ผู้ใช้ 4 บทบาท:

| บทบาท (`users.role`) | ใครคือ | อุปกรณ์หลัก | ทำอะไรได้โดยสรุป |
|---|---|---|---|
| `customer` | พนักงานของบริษัทลูกค้า (บางคนเป็น **Contact Person** = `approver=true`) | มือถือ | แจ้งปัญหา ดูงานตัวเอง เซ็นรับงาน ให้คะแนน อนุมัติคำขอสมัครของคนในบริษัท |
| `technician` | ช่าง | มือถือ | รับงาน บันทึก work log ออกใบรายงาน ขอ OT เบิกค่าเดินทาง บันทึกงานตัวเอง (งานบริการ/งานช่าง/**งานพิเศษ**) ดูทิกเก็ต LINE |
| `team_leader` | หัวหน้าทีมช่าง | คอม | มอบหมายงาน (เฉพาะช่างในทีมตัวเอง) อนุมัติ OT/ใบเบิก จัดการบริษัท/โปรเจกต์/MA |
| `admin` | ผู้ดูแลระบบ | คอม | ทุกอย่าง รวมถึงผู้ใช้ ตั้งค่าเอไอ LINE ถังขยะ บันทึกตรวจสอบ บันทึก**งานพิเศษ**เองได้ และเห็นงานพิเศษของทุกคน (หัวหน้าทีมสร้างงานพิเศษไม่ได้ แต่เห็นของทุกคน) |

ตรวจทั้งมือถือและคอมก่อนส่งงาน UI ทุกอย่างทำแบบ mobile-first สำหรับลูกค้า/ช่าง

### ธุรกิจโดยย่อ (ศัพท์ที่ต้องรู้)
- **บริษัทลูกค้า** (`customers`) = ผู้ที่เราให้บริการ (สัญญา `ma` / `oncall` / `project`) ต่างจาก **พาร์ทเนอร์** (`partners`) = ผู้นำงานมาให้เรา
- **สถานที่** (`sites`) = ที่อยู่ของบริษัท (มีลิงก์แผนที่ ละติจูด/ลองจิจูด) · **สาขา** (`branches`) = สาขาภายในของ Guru (ไม่ผูกบริษัท)
- **MA** (Maintenance Agreement) = งานตรวจเช็กประจำเดือนของลูกค้าสัญญา MA — ระบบสร้างงานให้อัตโนมัติทุกเดือน หัวข้อขึ้นต้น "ตรวจเช็ก MA" และมีเช็กลิสต์ในใบรายงาน
- **ทิกเก็ต (LINE)** = งานที่เกิดจากแชท LINE (OA "Guru IT Support") — แท็บ "ทิกเก็ต" ในเว็บ ต่างจาก "งาน" (tickets ที่เปิดในเว็บ) แต่ **ทิกเก็ต LINE ก็คือแถวในตาราง `tickets` เหมือนกัน** มี `line_cases` ผูกอยู่
- **ใบรายงาน** (`reports`, เลข `SR-2026-0001`) → ลูกค้า **เซ็นรับ** (`signoffs`, ลายเซ็น PNG) → **ให้คะแนน** (`ratings` 1–5) → ปิดงาน
- **OT** = ค่าล่วงเวลา ครั้งละ 400 บาท (ค่าอยู่ที่ server `OT_RATE`) · **เบี้ยเลี้ยงงานที่ช่างบันทึกเอง** 150 บาท (งานบริการ) / 200 บาท (งานช่าง `techJob`)
- **งานช่าง** (`tickets.job_kind='tech'`) = งานที่ช่างบันทึกเองให้ตัวเอง (ไม่มีบริษัทลูกค้า ต้องเลือกสาขา) · **งานพิเศษ** (`job_kind='special'`) = งานนอกระบบปกติที่ช่าง/แอดมินบันทึกย้อนหลังหรือล่วงหน้าเอง มีชื่องาน คำอธิบาย รูปหลักฐาน ค่างานที่คนบันทึกกำหนดเอง วันที่ และสถานที่ (ไม่บังคับ) — รายละเอียดหัวข้อ 15
- ค่าเงิน/ปี ใช้ปี พ.ศ. ในหน้าจอ ฐานข้อมูลเก็บ ค.ศ.

---

## 2. สถาปัตยกรรมภาพรวม

```
 ลูกค้า/ช่าง/หัวหน้า (เบราว์เซอร์ / PWA บนมือถือ)
        │ HTTPS
        ▼
 Cloudflare ──► Caddy (บน Ubuntu .20) ──► Next.js 16 "web" พอร์ต 3000  (เสิร์ฟไฟล์ static ใน public/ และ rewrite /api/* ต่อ)
                                              │ /api/*
                                              ▼
                                   Node API "guru-api" พอร์ต 4000 (ผูก 127.0.0.1)  ── PostgreSQL (guru_desk)
                                              │
              ┌───────────────────────────────┼───────────────────────────────┐
              ▼                               ▼                               ▼
        LINE Messaging API            Ollama บน .60 (เอไอ)              SMTP (ส่งเมลใบรายงาน/คำเชิญนัด)
   (webhook เข้า /api/line-bot/callback)  http://192.168.78.60:11434        Web Push (VAPID)
```

| ส่วน | ที่อยู่ | หมายเหตุ |
|---|---|---|
| เซิร์ฟเวอร์จริง ("**.20**") | `192.168.78.20` (Ubuntu) โดเมน `guru-tickets.com` | ติดตั้งที่ `/opt/guru-service` ผู้ใช้ SSH `guruit` · systemd: `guru-api`, `guru-web`, `caddy`, `postgresql` |
| เครื่องเอไอ ("**.60**") | `192.168.78.60` (Windows) | รัน Ollama พอร์ต 11434 เปิดให้เฉพาะ .20 · เครื่อง dev เข้าตรงไม่ได้ (ต้อง SSH tunnel ผ่าน .20) |
| เครื่อง dev ของเจ้าของ | Windows, repo ที่ `D:\ProJect\guru-service-desk` | พอร์ต 3000/4000 มักถูกใช้ → `start.cmd 3100 4100` |
| GitHub | `origin` = `https://github.com/GuruITGit/helpdesk` (private) · remote เสริม `guru-tickets` = `https://github.com/Teerapat010v2/guru-tickets.git` · สาขา `main` | push ทั้งสองที่เมื่อเจ้าของสั่ง (`git push origin main && git push guru-tickets main`) |

ประวัติย้ายระบบ: เดิม Vercel (เว็บ) + Render (API) + Supabase (DB) → ย้ายมาเครื่องเดียวบน Ubuntu .20 (ไม่ใช้ Docker; ไฟล์ Docker ใน `infrastructure/` ยังอยู่แต่ไม่ใช่ทางที่ใช้จริง)

---

## 3. เทคโนโลยี

- **Backend**: Node.js ≥ 22.18 **รันไฟล์ `.ts` ตรง ๆ** (ไม่ build) ไม่มี framework ใช้ `node:http` + `pg` เท่านั้น (dependency จริงมี 3 ตัว: `pg`, `nodemailer` (ส่งเมล), `web-push` (แจ้งเตือนเข้าเครื่อง))
- **Frontend**: "แอปเดิม" เป็น **สคริปต์ global ใน `frontend/src/web/*.ts`** (ไม่ใช่ React component) คอมไพล์ด้วย `tsc -p tsconfig.web.json` เป็น `frontend/public/js/*.js` (ไม่เก็บใน git) โหลดจาก `public/index.html` ด้วย `<script defer ... ?v=เลขเวอร์ชัน>` · **Next.js 16 (React 19) ใช้แค่เป็นตัวเปิดไฟล์ static + proxy `/api`** (`next.config.ts`, `app/layout.tsx`) ⚠️ `frontend/AGENTS.md` เตือนว่า Next.js เวอร์ชันนี้ API ต่างจากที่รู้จัก ให้อ่าน `node_modules/next/dist/docs/` ก่อนแตะ Next
- **DB**: PostgreSQL (บนเซิร์ฟเวอร์พอร์ตปกติ · เครื่อง dev ของเจ้าของใช้ PG 18 พอร์ต 5434) ชื่อ DB `guru_desk` · ผู้ใช้แอป `guru_app` (อ่าน/เขียนข้อมูลได้ **แก้โครงสร้างไม่ได้**) · migration รันด้วยผู้ใช้ `postgres`
- **เอไอ**: Ollama โมเดล `gemma4:12b-it-qat` (ต้องส่ง `think:false` ไม่งั้นโมเดลคิดจนโควตาหมด ตอบว่าง) ตัวแปร `OLLAMA_URL`, `OLLAMA_MODEL`, `OLLAMA_REPLY_MODEL` · ระบบปลุกโมเดลทุก 5 นาทีให้ค้างในการ์ดจอ (`warmModel`) · การ์ดจอ 16 GB ใส่ได้ตัวเดียว: ถ้าตั้งทั้งสองตัวแปรต้องใช้ชื่อเดียวกัน · ผลทดสอบ 30 ธ.ค. 2026: `gemma4:26b-a4b-it-qat` แม่นกว่า 12b เล็กน้อย โหลดครั้งแรก 45 วิ
- **ภาษา/ฟอนต์**: ไทยเป็นหลัก ฟอนต์ Prompt · ธีมสี `data-theme` light/dark (จำใน localStorage `gitsd-theme`)
- **PWA**: `manifest.webmanifest`, `sw.js` (Service worker ใช้รับ Web Push เท่านั้น ไม่แคชหน้า), ไอคอน `img/icon-{180,192,512}.png` (โลโก้ใหม่ 11 ธ.ค. 2026)

---

## 4. โครงสร้างโฟลเดอร์

```
guru-service-desk/
├─ AGENTS.md              กติกาสั้น ๆ สำหรับ AI ที่เข้ามาแก้ (อ่านก่อนเสมอ)
├─ README.md TODO.md      ภาพรวมเก่า / รายการค้าง (TODO ยาวมาก บางข้อทำแล้ว)
├─ package.json           คำสั่งรวม (typecheck, test, build, ai:play ...)
├─ start.cmd stop.cmd migrate.cmd dev-all.cmd   สคริปต์ Windows สำหรับเครื่อง dev
├─ backend/
│  ├─ src/server.ts       จุดเริ่ม: วนเรียก routes ตามลำดับ ใครตอบก่อนจบ ไม่มี = 404
│  ├─ src/config.ts       ค่าคงที่ (บทบาท หมวดงาน OT_RATE ฯลฯ)
│  ├─ src/database/       pool.ts (pool, inTx, audit) ssl.ts
│  ├─ src/common/         http.ts session.ts rules.ts auth.ts throttle.ts rev.ts schema.ts emails.ts
│  ├─ src/modules/<โมดูล>/*.routes.ts   เส้นทาง API (ฟังก์ชันคืน true เมื่อตอบแล้ว)
│  ├─ db/schema.sql  db/migrations/NNN_*.sql  run-all-pending.sql
│  ├─ knowledge/          ไฟล์ความรู้ .md ให้เอไอ LINE อ่าน (ดูหัวข้อ 9.7)
│  ├─ assets/line-menu/   รูปเมนู LINE (rich menu / imagemap)
│  ├─ scripts/            create-user, set-password, seed-demo, backup, setup-db ...
│  └─ test/line.test.mjs  ทดสอบแบบต่อ DB จริง (ไม่อยู่ใน npm test)
├─ frontend/
│  ├─ src/web/            app/*.ts (หน้าจอแยกตามเรื่อง 29 ไฟล์) app.ts (วาดหน้า + เริ่มระบบ) api.ts data.ts permissions.ts i18n.ts calimport.ts
│  ├─ public/             index.html css/style.css img/ js/(สร้างเอง) sw.js manifest line-stickers/ vendor/jsQR.js
│  │  ├─ outlook-helper/  ตัวช่วยเปิด Outlook (guru-outlook://) — เฉพาะ Windows
│  │  ├─ asset-collector/ collect.ps1 เก็บสเปคเครื่องลูกค้า
│  │  └─ line-helper/     ส่วนขยายเบราว์เซอร์ช่วยเปิดแชท LINE OA
│  └─ app/layout.tsx      Next.js เปลือก
├─ deploy/ubuntu/         setup.sh update.sh push-update.ps1 ... (ติดตั้ง/อัปเดตเซิร์ฟเวอร์)
├─ infrastructure/        docker-compose + Caddyfile (ไม่ได้ใช้จริง)
├─ docs/                  เอกสาร LINE รุ่นออกแบบ, PERF.md, ตัวอย่างใบรายงาน PDF
└─ tools/                 deploy.sh stamp-version.mjs ai-playground.mjs autosave.sh import-oa*.mjs line-redact.mjs test-sw.mjs
```

---

## 5. คำสั่งที่ใช้บ่อย (รันที่รากโปรเจกต์ `D:\ProJect\guru-service-desk`)

| คำสั่ง | ทำอะไร |
|---|---|
| `npm run typecheck` | ตรวจ TS ทั้ง backend และ frontend — **ต้องผ่านก่อน commit** |
| `npm test` | ทดสอบ backend (`node --test "src/**/*.test.ts"`) ปัจจุบันผ่าน 76 ข้อ |
| `npm run build:web --prefix frontend` | คอมไพล์ `src/web` → `public/js` |
| `npm run build` | คอมไพล์เว็บ + `next build` |
| `node tools/stamp-version.mjs` | อัปเดตเลข `?v=` ใน `index.html` (ถ้าอยู่นาทีเดียวกันให้เพิ่มเลขเองด้วยมือ) |
| `npm run ai:play` | หน้าเว็บทดลองคุยกับเอไอ LINE ในเครื่อง (พอร์ต 8799) ใช้ prompt/ด่านตรวจชุดเดียวกับของจริง |
| `bash tools/deploy.sh` | deploy ขึ้นเซิร์ฟเวอร์ (ดูหัวข้อ 11) |

กฎที่ลืมไม่ได้:
- แก้ไฟล์ใน `frontend/public` หรือ `frontend/src/web` → **ต้องเปลี่ยนเลข `?v=` ใน `index.html`** ไม่งั้นเบราว์เซอร์/Cloudflare ใช้ไฟล์เก่า
- เพิ่มไฟล์ใหม่ใน `public/` ต้องรีสตาร์ตเว็บ ไม่งั้น 404
- ข้อความ commit ลงท้ายด้วยบรรทัดแหล่งที่มา (ถ้าระบบกำหนด) และใช้ `git -c user.name=... -c user.email=...` ไม่ใช้อีเมลจริงของเจ้าของ
- LF→CRLF warning ของ git บน Windows เป็นเรื่องปกติ
- Postgres: ทุกพารามิเตอร์ `$n` ในคำสั่งต้องถูกอ้างอิงอย่างน้อยหนึ่งครั้ง ไม่งั้น error

---

## 6. Backend: การทำงานหลัก

### 6.1 การรับคำขอ
`server.ts` สร้าง `http.createServer` แล้ววนเรียก `routes[]` = `[systemRoutes, authRoutes, lineRoutes, botRoutes, stateRoutes, ticketRoutes, maRoutes, userRoutes, assetRoutes, partnerRoutes, customerRoutes, photoRoutes, notificationRoutes, projectRoutes, payReportRoutes, branchRoutes, joinRoutes, helperRoutes, mailRoutes, trashRoutes, dmRoutes, expenseRoutes, toolRoutes, auditRoutes, pushRoutes, overtimeRoutes]`
แต่ละ route จับคู่ method+path เอง คืน `true` เมื่อตอบแล้ว ถ้าไม่มีใครตอบ → 404
ถ้า error รหัส `42703`/`42P01` (คอลัมน์/ตารางหาย) → ตอบ 503 `migration_needed` (แปลว่าลืมรัน migration) · ทุก `POST` ที่สำเร็จ (<300) เรียก `bumpRev()` เพื่อให้หน้าเว็บที่เปิดอยู่รู้ว่าข้อมูลเปลี่ยน (`GET /api/rev` ถูก poll)

### 6.2 ยืนยันตัวตน/เซสชัน
- ล็อกอินอีเมล+รหัสผ่าน (`scrypt$salt$key`) → คุกกี้ `gd_session` (เก็บ hash ใน `sessions`) อายุ 30 วัน ต่ออายุทุกครั้งที่ใช้
- ล็อกการใส่รหัสผิด (`throttle.ts`) ต่อ IP+อีเมล, IP, อีเมล — เก็บในหน่วยความจำ
- ลืมรหัส: `/api/forgot` → ลิงก์ `/api/reset` (ตาราง `password_resets`)
- ตั้ง `COOKIE_SECURE=1` เมื่อเข้าผ่าน HTTPS (production ตั้งไว้)
- **การตรวจสิทธิ์ทำที่ server ทุกครั้ง** ใน `common/rules.ts`; `frontend/src/web/permissions.ts` มีไว้ซ่อนปุ่มเท่านั้น (ห้ามเชื่อฝั่งหน้าเว็บ)

### 6.3 วงจรสถานะงาน (`rules.ts: STATUS_FLOW`)
```
new → assigned → in_progress ⇄ pending
                    └→ resolved (รอลูกค้าเซ็นรับ) → closed
resolved/closed → in_progress ได้เฉพาะหัวหน้าทีม/ผู้ดูแล (ส่งกลับแก้ / เปิดซ้ำ)
```
ชื่อสถานะไทย: ใหม่ · มอบหมายแล้ว · กำลังดำเนินการ · พักงาน · รอลูกค้าเซ็นรับ · ปิดงาน
- ช่างเปลี่ยนสถานะได้เฉพาะงานที่ตัวเองรับ; `assigned` ต้องใช้การมอบหมาย (`canAssign`) ไม่ใช่การเปลี่ยนสถานะ
- หัวหน้าทีมมอบหมายได้เฉพาะช่างในทีมตัวเอง (`canAssignTech`); ผู้ดูแลได้ทุกคน
- ออกใบรายงาน (`/resolve`) แล้วถึงจะเข้า `resolved`; ลูกค้า/ช่างหน้างานเซ็น (`/signoff`, ลายเซ็นต้องเป็น PNG จริง ตรวจ signature + IHDR) → `closed`; ให้คะแนนหลังเซ็น (ลูกค้า 1 ครั้ง; ช่างให้ได้เฉพาะเซ็นหน้างาน ภายใน 15 นาที)
- ลูกค้ากด "ยังไม่เรียบร้อย" ส่งกลับได้ (ต้องบอกเหตุผล)
- ลบงาน = ย้ายเข้า **ถังขยะ** (30 วันแล้วลบถาวรโดยงานรายชั่วโมง) · ใช้ optimistic `version` ใน `tickets`

### 6.4 โมดูล (`backend/src/modules/`) — ทำอะไร
| โมดูล | หน้าที่ |
|---|---|
| `system` | `/api/health`, `/api/rev` |
| `auth` | login/logout/me/forgot/reset |
| `state` | `GET /api/state` = ข้อมูลทั้งหมดที่ผู้ใช้นี้ "มีสิทธิ์เห็น" ในรูปที่หน้าเว็บใช้ (งาน ผู้ใช้ บริษัท สถานที่ โปรเจกต์ ทิกเก็ต LINE …) — หน้าเว็บโหลดก้อนนี้แล้ววาดเอง |
| `ticket` | เปิดงาน/สถานะ/มอบหมาย/ใบรายงาน/เซ็นรับ/คะแนน/ความเห็น/worklog/แก้ไข/ลบ/ส่งเมลซ้ำ · `ticket.service` ใช้ร่วมกับ LINE |
| `ma` | ตารางงาน MA รายเดือน (`ma_schedules`, `ma_runs`) + `ma.jobs.ts` (สร้างงานอัตโนมัติทุกชั่วโมง, เตือน, purge ถังขยะ) |
| `user` `join` | จัดการบัญชี · ลิงก์ชวนสมัคร (`?join=รหัสบริษัท`) พนักงานสมัครเอง Contact Person อนุมัติ |
| `customer` `partner` `branch` | บริษัทลูกค้า+สถานที่ (ลิงก์แผนที่ผ่าน `map-url.ts` รับเฉพาะ http/https) · พาร์ทเนอร์ · สาขา |
| `asset` | อินเวนเทอรี่อุปกรณ์ของลูกค้า + สแกน QR/`Guru-Spec-Scan` (`x-scan-key` = `SCAN_KEY`) |
| `project` | โปรเจกต์ + ขั้นตอน (`project_tasks`) + บันทึกวันมาทำ + รายงานความคืบหน้ารายวัน (+เมล PDF) |
| `photo` | รูปแนบเก็บเป็น dataURL ในตาราง `photos` (ย่อ JPEG 1024px ที่หน้าเว็บ) · ลายเซ็น PNG · ข้อความเสียง ≤2 นาที |
| `notification` `push` | แจ้งเตือนในแอป (server สร้างเอง ผู้ใช้ส่งหากันตรง ๆ ไม่ได้) + Web Push (VAPID) |
| `mail` `helper` | SMTP ส่งใบรายงาน/คำเชิญนัด (ไม่ตั้ง `SMTP_HOST` = ไม่ส่ง ไม่ล้ม) · `helper/nonce` ตรวจตัวช่วย Outlook ที่ติดตั้งในเครื่อง |
| `overtime` `expense` `payreport` | OT (ขอเอง/มอบหมาย → อนุมัติ) · ใบเบิกค่าเดินทางพร้อมสลิป ≤7 รูป · รายงานยอดเงินที่ช่างเซ็น→หัวหน้าเซ็น |
| `dm` `tools` | แชทส่วนตัวทีมงาน (ไม่เกี่ยวงาน มีข้อความเสียง) · เครื่องมือ/ไฟล์ของทีม ≤50 MB |
| `trash` `audit` | ถังขยะ (กู้คืน/ลบถาวร) · บันทึกตรวจสอบ (`audit_log` เพิ่มอย่างเดียว) |
| `line` | **ใหญ่ที่สุด** (`bot.routes.ts` ~1,400 บรรทัด + `line.flow.ts` ฟังก์ชันล้วน) — ดูหัวข้อ 9 |

### 6.5 งานตั้งเวลาใน process (ไม่มี cron ภายนอก)
- `ma.jobs.ts`: สร้างงาน MA ทุกชั่วโมง (+15 วิหลังเริ่ม), เตือนทุกชั่วโมง, purge ถังขยะ (30 วิหลังเริ่ม + ทุกชั่วโมง)
- `bot.routes.ts`: `idleSweep` ทุก 15 นาที (ปิดงานเงียบ — ปิดอยู่ถ้า `LINE_IDLE_CLOSE_HOURS`=0), `alertUnclaimed` ทุก 2 นาที (แจ้งเตือนทิกเก็ตไม่มีคนรับ), เตือนปิดทิกเก็ตทุกวัน 17:00 จ–ศ, `scheduleAnalyze` (เอไอตั้งหัวข้อ/สรุปทิกเก็ตเบื้องหลัง)
- ทั้งหมดเป็น `setInterval` — รีสตาร์ต `guru-api` แล้วตัวจับเวลาเริ่มใหม่ (ค่า debounce ของเอไอในหน่วยความจำหายด้วย)

### 6.6 ตัวแปรสภาพแวดล้อม (ชื่อเท่านั้น — ค่าอยู่ใน `/opt/guru-service/backend/.env`, อ่านไม่ได้จาก dev, ห้ามพิมพ์ลงแชท)
`DATABASE_URL` `ADMIN_DATABASE_URL` `PORT` `API_HOST` `APP_URL` `PUBLIC_URL` `COOKIE_SECURE` ·
SMTP: `SMTP_HOST` `SMTP_PORT` `SMTP_USER` `SMTP_PASS` `MAIL_FROM` ·
Push: `VAPID_PUBLIC_KEY` `VAPID_PRIVATE_KEY` `VAPID_SUBJECT` ·
LINE: `LINE_CHANNEL_TOKEN` `LINE_CHANNEL_SECRET` `LINE_OA_ID` `LINE_OA_CHAT` `LINE_CAPTURE` `LINE_BOT_URL` `BOT_API_TOKEN` `LINE_VIEWERS` `LINE_TICKET_START` `LINE_TICKET_BUTTON` `LINE_TEAM_NEW_TICKET` `LINE_REMIND_HOUR` `LINE_HOLIDAYS` `LINE_ALERT_MIN` `LINE_AI_HOLD` `LINE_AI_AUTOCLOSE` `LINE_IDLE_CLOSE_HOURS` `TEAM_LINE_GROUP_ID` ·
เอไอ: `OLLAMA_URL` `OLLAMA_MODEL` `OLLAMA_REPLY_MODEL` · อื่น ๆ: `SCAN_KEY`
- `LINE_AI_HOLD`: ถ้า **ไม่ตั้งเป็น `0`** เอไอถูก "พัก" (ไม่ตอบเลย) — ค่านี้เจ้าของสั่งพักเมื่อ 30 พ.ย. 2026 ค่าบนเซิร์ฟเวอร์จริงตอนนี้ไม่ทราบ (อ่าน `.env` ไม่ได้) ดูผลจากล็อก `line-bot webhook: [...] → เก็บเอง (โหมด ...)` ที่บอกว่า "ปิด: ล็อกพักเอไอ" หรือไม่

---

## 7. ฐานข้อมูล

Schema พื้นฐาน `backend/db/schema.sql` + migration ต่อเนื่อง `backend/db/migrations/002…055` + `run-all-pending.sql` (รวมทั้งหมด รันซ้ำได้ปลอดภัย)
`update.sh`/`guru-deploy-apply` รัน migration ให้เองตอน deploy

ตารางหลัก (ตามกลุ่ม):
- **คน/องค์กร**: `users`, `sessions`, `password_resets`, `customers`, `sites`, `partners`, `branches`, `join_requests`
- **งาน**: `tickets`, `ticket_history`, `comments` (`vis` = public/internal), `worklogs`, `reports`, `signoffs`, `ratings`, `ticket_techs` (ช่างร่วม), `ticket_tech_excl`, `photos`
- **MA/อุปกรณ์**: `ma_schedules`, `ma_runs`, `assets`, `asset_scans`
- **โปรเจกต์**: `projects`, `project_tasks`, `project_visits`, `project_reports`
- **เงิน/เวลา**: `overtime_logs`, `ot_settings`, `expense_claims`, `pay_reports`
- **สื่อสาร**: `notifications`, `push_subscriptions`, `push_config`, `dm_messages`, `tools`
- **LINE**: `line_cases`, `line_contacts`, `line_groups`, `line_chat_links`, `line_reminders`, `bot_settings`
- **ระบบ**: `audit_log`

คอลัมน์สำคัญที่ AI ชอบพลาด:
- `tickets.id` = `T-1001…` (text) · `customers.id` = `C1…` · `users.id` = text (`u1`, `tech1`…) · งานจากลูกค้า LINE ที่ยังไม่รู้บริษัทใช้ลูกค้าพิเศษ `C-LINE-UNKNOWN`
- `tickets.work_mode` = `onsite`/`remote`; `type` = `service`/`complaint`; มี `planned_on/from/to`; `resolution` (migration 046); soft delete ผ่านคอลัมน์ `deleted_at` (ถังขยะ)
- `line_cases.ai` (jsonb) เก็บ flag ของเอไอ: `menu`, `intake`, `intakeCat`, `handoff`, `alerted`, `topic`, `botTitle`, `customerDone`, `bot`, `botAt` … **ห้ามเขียนทับทั้งก้อน** ต้อง merge (`|| jsonb_build_object(...)`) — เคยมีบั๊กที่ SQL วิเคราะห์ซ้ำลบ flag หาย
- `bot_settings` (แถวเดียว id=1): `enabled`, `mode`, `greet_text`, `msgs` (jsonb) เก็บ: `msgs.menu.{imagemap,holiday,holidayText}`, `msgs.topics`, `msgs.claim`/`done` (ข้อความ+สติกเกอร์ตอนรับ/เสร็จงาน), `msgs.custom` (สติกเกอร์ที่อัปโหลด), `msgs.ai.delay` (วินาทีที่เอไอรอ)
- ข้อความที่เอไอตอบถูกบันทึกเป็น `comments` โดย `by_user = 'ubot-ai'` (`AI_USER`)
- `tickets.job_kind` (NULL = งานปกติ · `'tech'` = งานช่าง · `'special'` = งานพิเศษ; CHECK constraint `tickets_job_kind_check` แก้ใน migration 054 ให้รับ `special`), `tickets.fee` (ยอดเงินของงานช่าง/บริการ/พิเศษ; เมื่อ `fee>0` นับเป็นเงินของช่าง), `tickets.branch` (migration 047), `tickets.customer_id` เป็น NULL ได้
- migration 055: ปรับ `ticket_history.at` และ `tickets.created_at` ของงานพิเศษเดิมให้เท่ากับวันที่ในใบรายงาน (`reports.at`) — รันซ้ำได้ปลอดภัย แตะเฉพาะ `job_kind='special'`

---

## 8. Frontend

- หน้าจอแยกเป็น 29 ไฟล์ตามเรื่องใน `frontend/src/web/app/*.ts` (ไฟล์ละ 80–540 บรรทัด, 19 ธ.ค. 2026 แยกจาก `app.ts` เดิมที่ยาว ~7,500 บรรทัด โดยไม่แก้โค้ด) + `app.ts` (วาดหน้า + เริ่มระบบ โหลดท้ายสุด) คอมไพล์เป็น `public/js/app/*.js` และ `public/js/app.js` · ทุกไฟล์เป็นสคริปต์ global ใช้ชื่อร่วมกัน ลำดับโหลดตาม `index.html`; ไฟล์อื่น: `data.ts` (ค่าคงที่), `api.ts` (เรียก backend + sync สถานะ), `permissions.ts` (ซ่อนปุ่ม), `i18n.ts` (ไทย/อังกฤษ ~2,100 บรรทัด), `calimport.ts` (นำเข้า .ics/.csv จาก Outlook)
- วาดหน้าด้วย template string + `innerHTML` (`renderAll()` เรียกใหม่ทุกครั้งที่ state เปลี่ยน) ไม่มี framework/virtual DOM; event ผูกด้วย `onclick="fn()"` inline → ฟังก์ชันต้องเป็น global
- สถานะอยู่ในตัวแปร global (`tickets`, `customers`, `currentUser`, `aiSet` ...) โหลดจาก `/api/state` แล้ว poll `/api/rev` เพื่อรีเฟรช
- เมนูล่าง/ซ้ายสูงสุด 5 ช่องต่อบทบาท (`tabsForAll`): ลูกค้า = หน้าหลัก, งานของฉัน · ช่าง = หน้าหลัก, งาน, ทิกเก็ต, **งานอื่นๆ**, … · หัวหน้า/แอดมิน = หน้าหลัก, งาน, ทิกเก็ต, **งานอื่นๆ**, ทีม ฯลฯ — แท็บ `id:'projects'` ชื่อบนเมนู "งานอื่นๆ" (ป้ายสั้น เพราะแถบซ้ายกว้างแค่ 72px) หน้านั้นรวม **โปรเจกต์** และ **งานพิเศษ** (ดูหัวข้อ 15.5) · เมนูสามขีด = ทางลัดผู้ดูแล + จัดการสาขา · หน้า "ฉัน" (โปรไฟล์, โหมดสี, ตั้งค่า)
- ภายในแต่ละไฟล์ใน `app/` แบ่งด้วยคอมเมนต์ `/* ---------- ชื่อส่วน ---------- */` (ค้นหาได้ เช่น "แท็บ LINE", "รายละเอียดงาน", "ใบเบิกค่าเดินทาง", "OT ของช่าง", "ผู้ใช้และสิทธิ์")
- ฟีเจอร์ฝั่งเครื่อง: พิมพ์ด้วยเสียง (Web Speech ไทย), OCR ไทย/อังกฤษในเครื่อง, สแกน QR ด้วย `vendor/jsQR.js` (ต้อง HTTPS), GPS ระยะ/เวลาถึง, ลายเซ็นบนจอ, ย่อรูปก่อนอัปโหลด, ใบรายงาน/รายงานสรุปพิมพ์เป็น PDF (A4), ใบรายงาน MA แบบ Customer Service Report
- ตัวช่วยฝั่ง Windows ที่ผู้ใช้ติดตั้งเอง: `guru-outlook://` (เปิดร่างเมล/นัดใน Outlook Desktop, สร้างได้แค่ "ร่าง", แนบเฉพาะ PDF ใน Downloads), `collect.ps1` เก็บสเปค
- CSS เดียว `public/css/style.css` (~6,000 บรรทัด) ใช้ตัวแปร CSS (`--text-2` ฯลฯ) มี override ท้ายไฟล์เยอะ (`html:root body ...`) ใหม่ ๆ ให้เติมท้ายไฟล์
- UI preference ของเจ้าของ: ลูกค้าเป็นศูนย์กลาง สีน้อย แบนเรียบ ใช้แท็บ มี 3 โหมดสี (ที่เจ้าของพูดถึง; โค้ด `data-theme` ปัจจุบันเห็น light/dark — ตรวจก่อนเพิ่มโหมด)

---

## 9. ระบบ LINE + เอไอตอบลูกค้า (ส่วนที่ซับซ้อนที่สุด)

### 9.1 ทางเดินข้อความ (ปัจจุบัน)
```
ลูกค้าพิมพ์ใน LINE OA (แชทเดี่ยว/กลุ่ม)
  → LINE ยิง POST https://guru-tickets.com/api/line-bot/callback (มี x-line-signature)
  → .20 ตรวจลายเซ็นด้วย LINE_CHANNEL_SECRET (ถ้าตั้งไว้ = โหมด "เก็บเอง")
  → captureLater → captureEvent: จับข้อความเข้า line_cases/ทิกเก็ต (เรียงคิวต่อบทสนทนา) แล้ว bumpRev
  → menuOnce  : ส่งเมนูภาพ 4 ปุ่มครั้งเดียวต่อทิกเก็ต
  → queueReply: debounce แล้ว autoReply (ตอบตามโหมด)
```
ถ้าไม่ตั้ง `LINE_CHANNEL_SECRET` แต่ตั้ง `LINE_BOT_URL` = โหมดเก่า: ส่งต่อ webhook ไปบอทภายนอกบน .60 (`:8090/callback`) — **ไม่ใช่ทางที่ใช้ตอนนี้** (เจ้าของสั่ง 5 ธ.ค. 2026 ให้ .20 ตอบเอง) แต่โค้ดและ API `/api/bot/*` (Bearer `BOT_API_TOKEN`) ยังอยู่

ปลายทางอื่น: `/api/line/webhook` (+ `line.service.ts`: ผูกบัญชีด้วยรหัส 6 หลัก, "แจ้ง <ปัญหา>", "สถานะ") · `/api/line-chat-link` · `/api/line-cases` (หน้าแท็บทิกเก็ต) · `/api/line-sticker/…` · `/api/line-img/<photoId>/<sig>` (ให้ LINE ดึงรูปที่ทีมส่ง ตรวจลายเซ็นแทนคุกกี้) · `/api/line-bot/{settings,menu,topics,messages,stickers,remind-close}` (แผงตั้งค่า เฉพาะแอดมิน/ช่าง)

### 9.2 โหมดเอไอ (ตั้งในเว็บ: ทิกเก็ต → ตั้งค่าเอไอ; UI โชว์ 3 โหมด)
| โหมด (`bot_settings.mode`) | ทำอะไร |
|---|---|
| `collect` เก็บข้อมูล | เก็บเข้าทิกเก็ตอย่างเดียว **ไม่ตอบลูกค้าเลย** (รอ 6 วินาทีแล้วไม่พูด) |
| `greet` ทักทาย | ตอบรับสั้น ๆ ครั้งเดียวต่อทิกเก็ต (ข้อความตั้งเองได้ `greet_text`) |
| `normal` ตอบปกติ | ตอบคำถาม + แนะนำแก้เบื้องต้น · เรื่องที่ทำเองไม่ได้ = เงียบ + แจ้งช่าง (โค้ดมี `full` ที่ซ่อน UI ปฏิบัติเหมือน normal) |

`modePerms`/`forBot` คำนวณสิทธิ์: `allowGreet`, `allowReply`, `allowSolve` (normal/full) ฯลฯ · `aiHold()` = พักเอไอทั้งระบบ (ดู 6.6) · เปิด/ปิด `enabled`

### 9.3 โหมดตอบปกติ — ลำดับตัดสินใจใน `autoReply` (เรียงตามโค้ดจริง)
1. **หน่วงเวลา**: รอให้ลูกค้าเงียบครบเวลา (ตั้งได้ที่ตั้งค่าเอไอ 5–300 วินาที ค่าเริ่ม 60; `msgs.ai.delay`) พิมพ์เพิ่ม = นับใหม่; โหมดอื่นรอ 6 วินาที · ส่งข้อความ: ถ้า token reply ยังไม่เก่า (<40 วินาทีนับจากเวลาข้อความ) ลอง reply (ฟรี) ไม่งั้น/ไม่สำเร็จ → **push** (นับโควตา OA)
2. เอไอเงียบทันทีถ้า: ช่างรับงานแล้ว/มีคนทีมตอบสาธารณะ (`staff_in`), ทิกเก็ตไม่ใช่ `new` ที่ยังไม่มีผู้รับ, ตอบครบ `AI_MAX_REPLIES`=6, ข้อความทักทาย/ขอบคุณสั้น ๆ (`SKIP_TEXT`), หรือข้อความในกลุ่มที่ไม่ใช่ขอความช่วยเหลือ
3. **ลูกค้าขอรีโมท** (`REMOTE_ASK_RE`: รีโมท/remote/rustdesk/anydesk/teamviewer/ultraviewer/ขอเข้าเครื่อง) → เอไอ **เงียบ + แจ้งเตือนช่าง** (`handoffToTeam`) ไม่ถามต่อ
4. **งานที่ต้องให้ช่างทำ** (`techJob` ใน `line.ai.ts`: ตั้งค่า/สร้างอีเมล บัญชี เซิร์ฟเวอร์ ติดตั้ง ย้าย เบิก นัดช่าง วันเข้า MA …) → เปิดทิกเก็ต ไม่ตอบ ไม่ถาม แจ้งช่างทันที (เจ้าของสั่ง 28 ธ.ค. 2026 · เลิกใช้ขั้นถามเก็บข้อมูลแล้ว)
5. **ไวรัส/แฮก** (`SECURITY_RE`) → ตอบคำแนะนำคงที่ (`AI_SECURITY`: ถอดสายแลน/ปิด Wi-Fi) แล้ว handoff เร่งด่วน
6. ที่เหลือ → ให้โมเดลร่าง (`aiDraft` + `draftPrompt`): 2–3 ประโยค แนะนำวิธีแก้ปลอดภัย 2–3 ข้อเรียงง่าย→ยาก ไม่ใส่เลขข้อ จบด้วยชวนลองแล้วแจ้งผล · ใส่ความรู้ `AI_BASICS` + `knowledgeFor()` (ไฟล์ .md) + `learnedFor()` (เคสเก่าที่คล้ายกัน)
   - ถ้าเคยตอบแล้ว (`sent>0`) และลูกค้าบอก "ลองแล้วไม่หาย/ยังเหมือนเดิม" (`NOT_FIXED_RE`) หรือโมเดลตอบ SKIP หรือคำตอบซ้ำเดิม (`isRepeat` bigram Jaccard ≥0.75) → **เงียบ + handoff** (ไม่พูดอะไรกับลูกค้า)
   - SKIP → เงียบ + แจ้งช่าง
   - ผ่าน **`safeReply`** (ด่านตรวจ): ห้ามพูดถึงรีโมท/RustDesk/AnyDesk/TeamViewer, ห้ามว่า "ส่งให้ช่าง/ทีมดู" หรือสัญญาว่าจะโทร/รีโมท, ห้ามขอรหัสผ่าน/OTP, ห้ามแนะนำปิด antivirus/firewall, ห้ามอ้างว่าเปลี่ยนรหัสผ่านให้ ฯลฯ
   - ผ่าน **`humanize()`** (Ollama เขียนสำนวนใหม่ให้เป็นธรรมชาติ รอ 8 วินาที, ตรวจ `humanizeOk` ถ้าไม่ผ่านใช้ต้นฉบับ) ยกเว้นข้อความที่ทีมเขียนเอง
   - ส่งเข้า LINE + บันทึกเป็น `comments` (`by_user='ubot-ai'`)
7. กฎเหล็กที่เจ้าของกำหนด: **เอไอห้ามขอรีโมทเอง**, **ห้ามบอกลูกค้าว่า "ส่งให้ช่าง"** — ถ้าทำเองไม่ได้ให้เงียบแล้วแจ้งเตือนทีม, ช่างรับงาน/ตอบแล้วเอไอเงียบทันที, ห้ามสัญญาลอย ๆ

### 9.4 `handoffToTeam` / การแจ้งเตือนทีม
- idempotent ผ่าน `line_cases.ai.handoff`; **ไม่ส่งข้อความหาลูกค้า**; ตั้ง `handoff` + `alerted`
- `alertTeam` แจ้งช่าง/หัวหน้า/แอดมินทุกคน (แจ้งเตือนในแอป + Web Push) และ push เข้ากลุ่ม LINE ทีม (`TEAM_LINE_GROUP_ID`) หัวข้อ "ลูกค้ารอช่างตอบ — เอไอทำต่อไม่ได้"
- `alertUnclaimed` กวาดทุก 2 นาที: ทิกเก็ตไม่มีคนรับเกิน `LINE_ALERT_MIN` (ค่าเริ่ม 10 นาที) ในเวลาทำการ (หรือเร่งด่วน) แจ้งครั้งเดียวต่อทิกเก็ต · ⚠️ หลัง deploy เคยยิงแจ้งเตือนทิกเก็ตเก่ารวดเดียว ~10 ใบ (ยังไม่แก้)

### 9.5 เมนูภาพ (imagemap) และปุ่มหัวข้อ
- ส่งครั้งเดียวต่อทิกเก็ต (`line_cases.ai.menu`) เมื่อลูกค้าส่งข้อความแรก (ไม่ใช่สติกเกอร์; รวมรูป/วิดีโอ) งานเดิมจบแล้วลูกค้าทักใหม่ = ทิกเก็ตใหม่ → ส่งเมนูอีก · ลูกค้าพิมพ์ "เมนู" หรือกดปุ่มถือว่าเห็นแล้ว (`markMenu`)
- 4 ปุ่ม (`TOPICS`): ขอรีโมท (`remote`, ถามเลข RustDesk ID), เหตุด่วน/ออนไซต์ (`urgent`), ปัญหาทั่วไป (`general`), ติดต่อเจ้าหน้าที่ (`contact`) — ข้อความถาม/ความเร่งด่วน/ประเภทงานแก้ได้ในแผงตั้งค่า (`msgs.topics`) ถ้าลูกค้าเล่าปัญหาไว้แล้ว `topicReply` จะไม่ถามซ้ำ (ยกเว้นเร่งด่วน)
- เวลาทำการ `officeHours()` (จ–ศ ตามเวลาไทย + `LINE_HOLIDAYS`); นอกเวลา/วันหยุดมี "เมนูวันหยุด (แจ้งเหตุด่วน)" `msgs.menu.holiday`
- Rich menu (แถบใต้ช่องพิมพ์) เปิด/ปิดได้ (`setRichMenu`)

### 9.6 ข้อความรับงาน/จบงานอัตโนมัติ
เมื่อช่างกด "รับงาน"/"เสร็จงาน" ระบบส่งข้อความ+สติกเกอร์ถึงลูกค้า (`msgs.claim`/`msgs.done`): ข้อความว่าง = ส่งเฉพาะสติกเกอร์; ทั้งคู่ว่าง = ใช้ค่าเริ่ม "ครับผม"; อัปโหลดสติกเกอร์ของทีมได้ (PNG ≤ 512px)

### 9.7 ฐานความรู้ของเอไอ
- ในโค้ด: `AI_BASICS` (ขั้นตอนพื้นฐานเช่น จอฟ้า/ปริ้นไม่ออก/เน็ตหลุด) ใน `line.flow.ts`
- ไฟล์: `backend/knowledge/*.md` (ไฟล์ขึ้นต้น `_` และ `README.md` ถูกข้าม) แบ่งหัวข้อด้วย `## ชื่อ` — `pickKnowledge` เลือก ≤2 หัวข้อ (ตัวอักษร 3 ตัวซ้อนกันเทียบ ไม่ใช่ semantic) ≤1,200 ตัวอักษร ใส่ใน prompt · มีผลหลัง deploy ไม่ต้องรีสตาร์ต
- เรียนรู้จากเคสเก่า: `learnedFor` (ทิกเก็ตที่ปิดแล้วและคล้ายกัน) — **ไม่มีการเทรน/fine-tune โมเดล** ความรู้ทั้งหมดอยู่ใน prompt/โค้ด/ไฟล์/DB บน .20; ไฟล์โมเดลอยู่บน .60 เท่านั้น

### 9.8 เครื่องมือทดสอบเอไอ
`npm run ai:play` → http://localhost:8799 (ใช้ `line.flow.ts` ชุดเดียวกับของจริง) ต้องต่อ Ollama ได้ — จากเครื่อง dev ต้องเปิด SSH tunnel: `ssh -i ~/.ssh/guru_deploy -N -L <พอร์ตเครื่อง>:192.168.78.60:11434 guruit@192.168.78.20` แล้วตั้ง `OLLAMA_URL=http://localhost:<พอร์ต>` · อย่าปิด/ฆ่า process ของเจ้าของ (เช่น playground พอร์ต 8799 ของเขา) — ฆ่าเฉพาะที่ตัวเองเปิด

### 9.9 เอกสารเก่าใน `docs/`
`line-bot-integration.md` (บอท .60 + ตาราง .env), `line-integration-design.md`, `line-ticket-workflow.md` — เขียนตอนที่บอทแยกอยู่บน .60 และโมเดล gemma3 **บางส่วนล้าสมัย** (ปัจจุบัน .20 ตอบเอง, โมเดล gemma4) ใช้เป็นบริบทประวัติเท่านั้น ยึดโค้ดเป็นหลัก

### 9.10 ข้อจำกัดที่รู้แล้ว (ยังไม่แก้)
- ลูกค้ากดปุ่มเมนูแล้วเงียบ → ไม่มี AI ตอบ (reply token ถูกใช้ไปกับปุ่ม)
- บรรทัด `push:` ว่างใน log ยังไม่แน่ใจว่าสำเร็จหรือไม่
- ข้อความเอไอบางครั้งยาวเกิน (เสนอไว้: ≤2 ประโยค/~100 ตัวอักษร, ตัดประโยคปิด, ร่างใหม่อัตโนมัติ — เจ้าของยังไม่ตอบรับ)
- ปุ่ม "ขอรีโมท" ในเมนูยังถามเลข RustDesk (เจ้าของออกแบบเอง ไม่แตะ)
- รูปที่ลูกค้าส่งบางครั้งโหลดไม่สำเร็จ (T-1176) ไม่เคยหาสาเหตุเจอ — เพิ่ม log `line image: …` ไว้แล้ว
- ทดสอบกับ LINE จริงครบทุกเส้นทางหลังการเปลี่ยนล่าสุด **ยังไม่ได้ทำ**

---

## 10. อีเมลและนัดหมาย
- ใบรายงานส่งอีเมลให้ลูกค้าหลังจบงาน (บังคับยืนยันหลังจบงาน): งาน MA → หัวหน้าพนักงานของบริษัท (ไม่มีก็อีเมลบริษัท) · แนบ PDF ไทย + อังกฤษ · CC ทีม support
- คำเชิญนัด (ICS) ส่งเองจากระบบหลังมอบหมาย/วางนัด ไม่ต้องใช้ Outlook ในเครื่อง; ทางเลือกคือตัวช่วย `guru-outlook://`
- ไม่ตั้ง `SMTP_HOST` = ข้ามการส่งเงียบ ๆ

---

## 11. Deploy / Backup / ปฏิบัติการ

### 11.1 Deploy (เครื่อง dev → .20) — **ทำเมื่อเจ้าของสั่ง "ขึ้นเลย" เท่านั้น**
```bash
npm run typecheck && npm test      # ต้องผ่าน
git commit ...                     # ต้อง commit ก่อน (deploy.sh ปฏิเสธถ้ามีไฟล์ค้าง)
bash tools/deploy.sh               # ใช้กุญแจ ~/.ssh/guru_deploy
```
`deploy.sh` ทำอะไร: (1) ตรวจว่าไฟล์บนเซิร์ฟเวอร์ตรงกับ commit ที่ deploy ครั้งล่าสุด (`.git/guru-last-deploy`) — ถ้าต่าง **หยุด** (กันทับงานที่ใครแก้บนเซิร์ฟเวอร์; `FORCE=1` ข้าม) (2) `git archive HEAD` เป็น tar (ไม่ใช้ autocrlf) (3) scp ขึ้น `/tmp/guru-src.tar` แล้วเรียก `sudo -n /usr/local/bin/guru-deploy-apply` ซึ่งวางโค้ด → `update.sh` (สำรอง `guru-backup` → `npm ci` → migration `run-all-pending.sql` + grant ให้ `guru_app` → build เว็บ+stamp เวอร์ชัน → restart `guru-api guru-web`)
- แก้บั๊กไว้แล้ว: ชื่อไฟล์ภาษาไทยทำให้ตัวตรวจเทียบเพี้ยน (ใช้ `core.quotepath=off`)
- **ตรวจหลัง deploy ทุกครั้ง**: `https://guru-tickets.com/` = 200, `/api/helper/nonce` = 401, `systemctl is-active guru-api` = active, `journalctl -u guru-api --since "3 min ago"` ไม่มี error

### 11.2 Backup
- เซิร์ฟเวอร์: cron 02:30 ทุกวัน (`/usr/local/bin/guru-backup` → `/var/backups/guru`, เก็บ 14 วัน) + สำรองก่อน deploy ทุกครั้ง · ไฟล์เก่าใน `/home/guruit/guru-backups` (dump ฐานข้อมูลล่าสุดที่เห็น 1 ธ.ค. 2026) · ควรก๊อปไปเครื่องอื่นด้วยเสมอ
- สำรองโค้ดมือ: tar `/opt/guru-service` (ไม่รวม `node_modules`, `.next`, `.env*`, `backups/`) แล้วดึงลง `D:\Guru-Backup\` — ไฟล์นี้ **ไม่มีฐานข้อมูลและไม่มี `.env`** · ล่าสุด 11 ธ.ค. 2026: `guru-service-20261211-1730.tar.gz` + `guru-git-7720de8.zip` (สำรองฐานข้อมูลเองต้องใช้สิทธิ์ `postgres` บนเซิร์ฟเวอร์ — เครื่อง dev/ผู้ช่วยทำไม่ได้)
- `tools/autosave.sh` = hook auto-commit ของ Claude Code (ถ้าเปิด)

### 11.3 ติดตั้งเครื่องใหม่
`deploy/ubuntu/README.md` + `setup.sh` (Postgres + API + เว็บ + Caddy ผ่าน systemd; HTTPS ใน LAN ใช้ Caddy `tls internal` ต้องติดตั้ง root cert บนอุปกรณ์) · คืนข้อมูลด้วย `DUMP=<ไฟล์.dump>` · ต้องใส่ `.env` เอง (SMTP/LINE/VAPID/Ollama)

### 11.4 ความปลอดภัยที่ทำไว้
`API_HOST=127.0.0.1` (API ไม่เปิดตรง) · ลายเซ็น webhook LINE ตรวจ HMAC · ลิงก์แผนที่รับเฉพาะ http/https · ลายเซ็น/รูปตรวจชนิดไฟล์จริง · session hash · ล็อกรหัสผิด · บันทึกตรวจสอบ · privacy: ข้อความลูกค้าไม่ถูก log ตัวเนื้อหา (log เฉพาะชนิดเหตุการณ์) · `tools/line-redact.mjs` ไว้ปกปิดข้อมูลก่อนส่งออก

---

## 12. ทดสอบ
- `npm test` = unit test ฟังก์ชันล้วน (`*.test.ts` ข้างไฟล์: LINE flow/reply/safeReply/intake/knowledge, MA schedule, emails, http, throttle ...) ผ่าน 76 ข้อ ณ 11 ธ.ค. 2026 (ฟีเจอร์งานพิเศษ/ยอดเงินอยู่ในไฟล์หน้าเว็บและ route ที่ต่อ DB จึงไม่มี unit test · หน้าเว็บมีเทสต์กดทุกปุ่มด้วยข้อมูลปลอม `tools/ui-test/run.mjs` (19 ธ.ค. 2026: 2,372 ขั้น 4 บทบาท × มือถือ/คอม) ตรวจว่าไม่มี error และหน้าจอเหมือนต้นแบบ ไม่ได้ตรวจกับฐานข้อมูลจริง)
- `backend/test/line.test.mjs` ทดสอบต่อ DB จริง (เปลี่ยน `bot_settings` ชั่วคราวแล้วคืนค่า) **อย่ารันกับ DB จริงของ production**
- `tools/test-sw.mjs` (service worker), `tools/test-calimport.mjs` (นำเข้าปฏิทิน)
- `tools/ui-test/run.mjs` เทสต์หน้าเว็บอัตโนมัติด้วยข้อมูลปลอม (`fixture.mjs` + API ปลอมใน `server.mjs`): 4 บทบาท × มือถือ/คอม กดทุกปุ่ม เปิดทุกงาน/ใบรายงาน/โปรเจกต์ → จับ error + เทียบหน้าจอกับต้นแบบ (`save <ชื่อ>` / `compare <ชื่อ>`; `ROLES=` `VPS=` เลือกบางชุด; `WEB_ROOT=` ใช้ public ของเวอร์ชันอื่นเป็นต้นแบบ) · ไม่ครอบคลุม: สว่าง-มืด, อังกฤษ, การส่งข้อมูลไป server จริง, ปุ่มที่ออกนอกเว็บ/พิมพ์/ดาวน์โหลด/กล้อง
- UI ส่วนที่เหลือตรวจมือ (สว่าง-มืด/ไทย-อังกฤษ)
- ไม่ได้รันในเครื่อง dev ได้ทุกอย่าง: เอไอต้อง tunnel ไป .60, LINE webhook ต้องเป็น production

---

## 13. สิ่งที่ AI ผู้มาใหม่ควรทำ/ไม่ทำ

ทำ:
- อ่านโค้ดจริงก่อนเชื่อเอกสาร (เอกสาร/TODO บางส่วนเก่า) · ค้นหาด้วยคอมเมนต์หัวข้อไทยใน `frontend/src/web/app/*.ts` และ `bot.routes.ts`
- แก้แล้วรัน `npm run typecheck` + `npm test` · เพิ่มเทสต์เล็ก ๆ ถ้าเป็นตรรกะใหม่ (ฟังก์ชันล้วนใน `line.flow.ts` เทสต์ง่ายที่สุด)
- เปลี่ยนเลข `?v=` เมื่อแตะ frontend · commit ทุกการเปลี่ยนแปลง (เจ้าของอยากให้ commit ทุกครั้ง) · บอกเจ้าของเป็นภาษาไทยสั้น ๆ ว่า "ยังไม่ได้ตรวจอะไร" และความเสี่ยง
- เสนอ "ขึ้นเว็บจริงเลยไหม" แล้วรอคำตอบ ไม่ deploy เอง

ไม่ทำ:
- อย่าอ่าน/พิมพ์ `.env` อย่าใช้สิทธิ์ sudo อ้อมไปอ่านความลับ
- อย่าเปลี่ยนข้อความ/สไตล์ของเอไอแบบที่เจ้าของเคยปฏิเสธ (ดูกฎเหล็กหัวข้อ 9.3 ข้อ 7)
- อย่าแก้ไฟล์บนเซิร์ฟเวอร์ตรง ๆ, อย่า `git push`/deploy โดยไม่ถูกสั่ง, อย่าฆ่า process ที่ไม่ได้เปิดเอง
- อย่าทดสอบนัดหมาย/อีเมลกับ Outlook ของเจ้าของ และอย่าใช้ `lineUserId` ของลูกค้าจริงในการทดสอบ

---

## 14. ข้อควรระวังเชิงเทคนิคที่เคยพลาด (กันซ้ำ)
- SQL อัปเดต `line_cases.ai` ต้อง merge ไม่ใช่ทับ (เคยลบ flag เมนู/intake/handoff)
- helper ชื่อ `grams` ชนกันใน `line.flow.ts` → ใช้ `normRp/gramsRp`; regex `\p{P}` ต้องมี flag `u`
- ถามเก็บข้อมูลต้องอ้างอิงด้วย **ดัชนีลำดับ** ไม่ใช่นับจำนวนข้อความ (ลูกค้าตอบอีเมลก่อนทำให้ข้ามข้อ)
- เมนูภาพเคยส่งซ้ำเพราะ flag รายวัน → เปลี่ยนเป็นต่อทิกเก็ต
- `deploy.sh` เคยหยุดเพราะชื่อไฟล์ไทยถูก quote — แก้แล้ว
- เซิร์ฟเวอร์ถูกแก้ไขตรง ๆ ได้โดยคนอื่น (มีไฟล์ที่ไม่ใช่ของ commit) ให้ดึงมารวมก่อน deploy เสมอ
- ยอดเงินช่างต้องมาจาก `techPay` ฟังก์ชันเดียวเท่านั้น (หัวข้อ 15.6) — เคยมี 3 สูตรต่างกัน (ป้ายหัวเว็บ นับถึงวันนี้ · การ์ดเดือน นับเฉพาะงานที่ไปหน้างาน · ใบรายงาน นับตามช่วงที่เลือก) ทำให้ยอดไม่ตรงกัน
- ช่วงวันที่ของยอดเงินห้ามตัดที่ "วันนี้": งานพิเศษลงวันล่วงหน้าได้ จะหายจากยอดเดือนนี้
- `new Date('2026-13-45T00:00:00Z').toISOString()` **โยน RangeError** — ต้องเช็ก `Date.parse` ก่อนเสมอ (ในโค้ดตรวจวันที่ของ route)
- งานที่ลงวันย้อนหลัง/ล่วงหน้า ต้องตั้งวันที่ให้ครบทุกที่ (`reports.at`, `ticket_history.at`, `tickets.created_at`) ไม่งั้นหน้ารายการ (อ่านจากประวัติ) กับรายงาน (อ่านจากใบรายงาน) แสดงคนละวัน
- CSS `.kindpick` (ปุ่มชนิดงาน) มีหลายที่ใช้ร่วม (ฟอร์มสร้างงาน/โปรเจกต์/งานพิเศษ/ลูกค้า) อย่าเติมกฎที่ทำให้ปุ่มเล็กลงเฉพาะที่ — เคยทำให้ข้อความถูกตัด ตอนนี้ใช้ `repeat(auto-fit,minmax(170px,1fr))` ท้ายไฟล์ CSS
- Cloudflare "Always Online" แคชหน้าเก่าถ้า origin ตอบ 502 ตอนรีสตาร์ต → Caddy ตั้ง `lb_try_duration` รอไว้แล้ว

---

## 15. งานช่าง / งานพิเศษ / ยอดเงินช่าง (เพิ่ม 11 ธ.ค. 2026)

### 15.1 ชนิดงานที่นับเป็น "ของช่าง"
`isTj(tk)` (หน้าเว็บ) = `tk.jobKind === 'tech' || 'special'` ใช้แทนเงื่อนไข `jobKind==='tech'` เดิมทุกจุด (หน้างาน ปุ่ม กล่องปิดงาน `typeOf` ฯลฯ) · งานทั้งสองชนิดอยู่กลุ่ม `typeGroup` = `service` จึง **ไม่เข้าเงื่อนไขบังคับส่งเมลยืนยัน** (`mailRequired = t => tkCatOf(t) !== 'service'`)

| ชนิด | `job_kind` | ใครสร้างได้ | ลูกค้า | ปิดงาน |
|---|---|---|---|---|
| งานบริการปกติ | NULL | ลูกค้า/ช่าง/หัวหน้า/แอดมิน | มี | ตามวงจรปกติ ต้องเซ็นรับ |
| งานช่าง | `tech` | ช่าง (บันทึกให้ตัวเอง), หัวหน้า/แอดมินเลือก "งานช่าง" | ไม่มี (ต้องเลือกสาขา) | ปิดโดยออกใบรายงาน (สรุป ≥10 ตัวอักษร, รูป ≥2) ไม่ต้องเซ็น |
| **งานพิเศษ** | `special` | **ช่าง และ แอดมิน เท่านั้น** (หัวหน้าทีม 403) | ไม่มี | **ปิดทันทีตอนบันทึก** พร้อมใบรายงานอัตโนมัติ |

### 15.2 งานพิเศษ — ฝั่ง API (`POST /api/tickets` ใน `backend/src/modules/ticket/ticket.routes.ts`, สาขา `b.special === true`)
เนื้อหาที่ส่ง: `{ special:true, subject, desc, fee, date?, location?, photos[] }` · ตอบ `{ id }`
ตรวจ (ผิด → 400 `{error}`): บทบาทไม่ใช่ช่าง/แอดมิน → **403**; schema ไม่มี `job_kind`/`fee` → `migration_needed`; `subject` ว่างหรือ >120 → `invalid_subject`; `desc` ว่าง → `invalid_text`; `photos` ว่าง → `special_photos`; `fee` ว่าง/ไม่ใช่ตัวเลข/ติดลบ/เกิน 1,000,000 → `invalid_amount`; `date` ไม่ใช่ `YYYY-MM-DD` จริง หรือนอก 2000-01-01…2100-12-31 → `invalid_date` (**อดีตและอนาคตได้ทั้งหมด**); `location` ตัดที่ 100 ตัวอักษร
ขั้นตอน: `openTicketTx` สร้างงาน (type service, ไม่มีบริษัท/สถานที่, category `other`, priority `medium`, ความเห็นแรก = คำอธิบาย, รูปแนบ) → ใน transaction เดียว: `update tickets set job_kind='special', fee, assignee_id=me, status='closed', version+1` · `setTechs([me])` · `insert reports` (เลข `SR-ปี-ลำดับ` จาก `report_seq`, summary = คำอธิบาย, hours 0, `at` = วันที่ที่ลง 12:00 หรือ `now()` ถ้าไม่ลง) · `ticket_history` new→closed (เหตุผล "บันทึกงานพิเศษ (ไม่ต้องเซ็นรับ): …") · ถ้ามีวันที่ลง → ตั้ง `ticket_history.at` และ `tickets.created_at` เป็นวันนั้น 12:00 ด้วย · `audit` "งานพิเศษ T-xxxx" · แจ้งเตือนผู้ดูแล/หัวหน้า (ไม่รวมตัวเอง) "มีการบันทึกงานพิเศษ"

### 15.3 งานพิเศษ — ฝั่งหน้าเว็บ (`frontend/src/web/app/*.ts` เช่น `pay.ts`, `ticket.ts`)
- ฟอร์มสร้างงาน (`openCreate`): ปุ่มชนิดงาน `.kindpick` = งานช่าง/บริการ · **งานพิเศษ** (เฉพาะช่าง/แอดมิน, ไอคอนดาว) · MA · โปรเจกต์ — กดงานพิเศษ → `setCreateKind('special')` → `openSpecialForm(หัวข้อที่พิมพ์ไว้)`
- `openSpecialForm(subj)`: โมดัลสองคอลัมน์ขนาดเดียวกับฟอร์มสร้างงาน (`.create-grid`) ซ้าย = ชื่องาน, อธิบายการทำงาน (พิมพ์/พูด), รูปหลักฐาน; ขวา = ค่างาน (บาท, บังคับ), วันที่ทำงาน (ไม่บังคับ ว่าง = วันนี้; พิมพ์ `วว/ดด/ปปปป` หรือปุ่มเลือกวัน; ปีพุทธ ≥2400 แปลงให้), สถานที่ (ไม่บังคับ) · แถวปุ่มชนิดงานด้านบนยังอยู่ครบ (`goCreateKind(...)` สลับกลับฟอร์มอื่น) · ฟอร์มสร้างโปรเจกต์ (`openProjectForm`) ก็มีปุ่มงานพิเศษให้แอดมิน
- `submitSpecial()` ตรวจฝั่งหน้าเว็บ (ชื่อ, อธิบาย, รูป ≥1, ค่างาน 0–1,000,000, วันที่ถูกรูปแบบ) → `call('/tickets', {special:true,…})` → ปิดโมดัล + เปิดงานที่สร้าง
- ป้ายชนิด: `jobKindTag` ขึ้น "งานพิเศษ"/"งานช่าง"/"บริการ" (เห็นเฉพาะพนักงาน); หน้ารายละเอียดงานพิเศษมีแถว "วันที่ทำงาน" (อ่านจาก `report.at`) แทน "วันและเวลา (นัด)"

### 15.4 ข้อความ error ที่ผู้ใช้เห็น
ตารางแปลรหัส error → ข้อความไทยอยู่ใน `frontend/src/web/api.ts` (ฟังก์ชัน `call()` ใช้) — รหัสใหม่ของงานพิเศษ (`special_photos`, `invalid_date`, `invalid_amount`) **ยังไม่มีคำแปลเฉพาะ** (หน้าเว็บตรวจก่อนส่งจึงแทบไม่โผล่) และข้อความใหม่ทั้งหมด **ยังไม่มีคำแปลอังกฤษใน `i18n.ts`**

### 15.5 หน้า "งานอื่นๆ" (`renderProjects`, แท็บ `projects`)
- หัวหน้า: "งานอื่นๆ" (ลูกค้าเห็น "โปรเจกต์") · ชิปชิดซ้ายในเฮดเดอร์ (ส่งผ่าน `pageHead(..., { mid })` ใช้คลาสเดียวกับหน้างาน MA/ทิกเก็ต) = **โปรเจกต์ (จำนวน)** / **งานพิเศษ (จำนวน)** — พนักงานเห็นทั้งสองชิป ลูกค้าเห็นโปรเจกต์อย่างเดียว
- ตัวแปรสถานะ `pjFilter`: `active` | `done` | `special`; `setPjKind(k)` สลับชิป, `setPjFilter(k)` สลับ กำลังทำ/เสร็จแล้ว (แสดงเฉพาะโหมดโปรเจกต์)
- โหมดงานพิเศษ: รายการ `visibleTickets(u)` ที่ `jobKind==='special' && report` เรียงตามวันที่ใบรายงานใหม่→เก่า การ์ดเดียวกับหน้างาน (`jobCard`) · บรรทัดสรุป "N งาน · รวมค่างาน ฿… (· เห็นทุกคน สำหรับหัวหน้า/แอดมิน)" · ช่างเห็นเฉพาะของตัวเอง แอดมิน/หัวหน้าเห็นทุกคน (รายการนี้ยังไม่แสดงชื่อคนทำบนการ์ด — ถ้าสับสนว่าใครทำ ต้องเปิดดูงาน)
- สร้างงานพิเศษ/โปรเจกต์ผ่านปุ่ม "สร้างงาน" ด้านบน (เลือกชนิดงาน) — หน้านี้ไม่มีปุ่มบวกของตัวเองแล้ว

### 15.6 ยอดเงินช่าง — **แหล่งตัวเลขเดียว: `techPay(id, from, to, types, otOverride)`**
- `techRange` เลือกงานที่ `t.report` มี, วันที่ `dayOf(report.at)` อยู่ในช่วง, `workOf(t,id)` (ช่างอยู่ในงาน และไม่ถูกแอดมินเอาออก `ticket_tech_excl`), และชนิดตามช่องติ๊ก (MA / อื่น ๆ); เงินต่อใบ = `jobFee(t)`: งาน MA = ค่า On-site ของสถานที่/บริษัท (รีโมท = ไม่มี), งานอื่น = `tickets.fee` ถ้า >0
- `techPay` เพิ่ม: `ma`, `sv` (รวมงานที่ไม่ใช่ MA), **`svk`** แยก 4 หมวด (`svc` งานบริการ/แจ้งเหตุ · `line` ทิกเก็ต LINE · `tech` งานช่าง · `special` งานพิเศษ — ยอดรวมของ `sv` เท่าเดิม), `pw/pj/pjDays` (โปรเจกต์ = วันละ `dayFee` ต่อวันที่ไปทำงาน), `ot`, `total`
- ผู้ใช้ `techPay`: การ์ดยอดเงิน (`payRangeCard`), ใบรายงาน/PDF (`workReportHtml`: ตารางสรุปและตารางงานแยกตาม `svk` ทีละหัวข้อ), หน้าข้อมูลช่างของแอดมิน, ตารางสรุปรายเดือน/CSV (`payRows`), **ป้ายสีฟ้าบนหัวเว็บ "เดือนนี้"** (`monthAll` → `monthTotalChip`) · **กฎ: ทุกที่ที่แสดงเงินรวมต้องเรียก `techPay` ห้ามคิดสูตรใหม่**
- ช่วงวันที่ค่าเริ่มต้น `payBounds()` = **ทั้งเดือนนี้ (วันที่ 1 ถึงสิ้นเดือน)** ไม่ตัดที่วันนี้ (เพื่อรวมงานพิเศษที่ลงวันล่วงหน้า) · `monthEnd(ym)` = สิ้นเดือน · ปุ่ม "ทั้งเดือน" ในปฏิทินย่อก็เป็นสิ้นเดือน · ปฏิทินเลือกวัน **ล่วงหน้าไม่ได้** (ปุ่มวันอนาคตถูก disable) แต่ช่วงที่เลือกขยายถึงสิ้นเดือนได้
- กันตกหล่น: ถ้ามีงานพิเศษของช่างคนนี้ที่ออกใบรายงานแล้วแต่วันที่อยู่นอกช่วงที่เลือก (เช่น คนละเดือน) การ์ดจะขึ้นปุ่ม "มีงานพิเศษนอกช่วงนี้อีก N งาน (฿…) — กดเพื่อดูทั้งหมด" → `payShowAll(id)` ขยายช่วงให้ครอบคลุมทุกงานพิเศษ
- ติ๊กเอาประเภทงานออกที่การ์ด (MA / โปรเจกต์ / บริการ-ช่าง-พิเศษ) จะทำให้ยอดการ์ดน้อยกว่าป้ายหัวเว็บ ซึ่งนับทุกประเภทเสมอ (ตั้งใจ)
- รายงานสรุปงาน (แท็บรายงาน): กราฟ "ประเภทงานที่เปิดใหม่" มีแท่ง งานบริการ / งานช่าง / งานพิเศษ แยกกัน · **ยังไม่แยก**: กราฟแท่งรายเดือนบนแดชบอร์ด (`DASH_KL`/`TY`), คอลัมน์สรุปใน CSV แบบไม่ละเอียด (`sv` ก้อนเดียว), ตารางบริษัท

### 15.7 สิ่งที่ยังไม่ได้ยืนยัน / ข้อสังเกต
- ผู้ช่วยไม่มีสิทธิ์ `postgres` จึง **ตรวจในฐานข้อมูลจริงไม่ได้ว่า migration 054/055 ถูกใช้แล้ว** (ดูจากผล deploy ที่ไม่ล้ม และว่าสร้างงานพิเศษสำเร็จบนเว็บจริงแล้ว — มีงานพิเศษของ priyakorn อยู่ในระบบ)
- กรณีช่าง priyakorn: แท็บงานพิเศษนับ 6 งาน แต่หน้า "ฉัน" เห็น 4–5 งาน สาเหตุที่แก้แล้ว: ป้าย/การ์ดคนละสูตรและตัดช่วงที่วันนี้, วันที่ในประวัติไม่ตรงกับใบรายงาน · **ยังไม่ทราบแน่** ว่ามีงานที่หายอีกหรือไม่ (นับ "เสร็จ 6 งาน" ในหน้าทีมนับงานปิดทุกชนิดตลอดเวลา ซึ่งต่างจากยอดเงินที่นับเฉพาะงานที่มีใบรายงานในช่วงเดือน) — ถ้าเจออีก ให้เปิดงานที่หายแล้วดู `report.at`, `techs`, `jobKind`
- ยังไม่มีหน้าแก้ไข/ลบงานพิเศษโดยเฉพาะ (ใช้ปุ่มแก้ไขงานเดิมและถังขยะของแอดมิน)


---

## 16. ประวัติการเปลี่ยนแปลงล่าสุด (หลัง `dcf1587`, 11 ธ.ค. 2026 · เรียงเก่า→ใหม่)
| commit | สรุป |
|---|---|
| `4b39fd2` | เพิ่ม**งานพิเศษ**: migration 054, route `special:true`, ฟอร์ม, ป้ายชนิดงาน |
| `6267ece` | ป้ายเมนู/แท็บงานพิเศษ รายการประวัติงานพิเศษ แสดงวันที่ทำงานในรายละเอียด |
| `c9574e1` | รายงานแยก งานบริการ / งานช่าง / งานพิเศษ (`svk`) และกราฟประเภทงานเปิดใหม่ |
| `b871605` | ป้ายเมนูไม่ล้นแถบ · รายงานแยก ทิกเก็ต LINE ออกจากงานบริการ |
| `fe7612d` `980d2ab` `f8fcce8` | แก้ปุ่มชนิดงาน (แถวเดียว/ขนาดเต็ม/auto-fit) ลบปุ่มบวกซ้ำ ปุ่มงานพิเศษในฟอร์มโปรเจกต์ |
| `0a8bb78` `f445cd6` | ตัด "(ค่าเดินทาง)" ออกจากชื่อแถวงานโปรเจกต์ในใบรายงาน · bump `?v=` |
| `5cb9e75` `22f9282` `1a7034b` `769b594` | หน้า "งานอื่นๆ": สลับ โปรเจกต์/งานพิเศษ เป็นชิปชิดซ้ายในเฮดเดอร์ ป้ายเมนู "งานอื่นๆ" |
| `179665c` | ฟอร์มงานพิเศษเป็นสองคอลัมน์ขนาดเท่าฟอร์มสร้างงาน |
| `f80f263` | งานพิเศษใส่วันที่ไหนก็ได้ (2000–2100) |
| `c3bb551` | การ์ดยอดเงิน: ปุ่มแจ้งงานพิเศษนอกช่วง |
| `52fca67` | งานพิเศษ: ประวัติ/วันที่สร้างตามวันที่ลง · migration 055 |
| `b00a8d4` `d38fa88` `7720de8` | ยอดเงิน: ช่วงเริ่มต้นทั้งเดือน, การ์ดเดือนและป้ายหัวเว็บใช้ `techPay` ชุดเดียวกับใบรายงาน |

ก่อนหน้านั้นวันเดียวกัน (อยู่ใน `2bc0e5c` ลงมา): เอไอเงียบ+แจ้งช่างเมื่อลูกค้าขอรีโมท (`bc80e87`), โลโก้/ไอคอนใหม่ (`d51d0cf`), หน่วงเวลาตอบเอไอตั้งได้ (`6c899bd` `2bc0e5c`), แก้ `deploy.sh` ชื่อไฟล์ไทย (`0dca912`)

### งานที่ค้าง/ข้อเสนอที่เจ้าของยังไม่ตอบรับ
- ย่อข้อความเอไอ (≤2 ประโยค/~100 ตัวอักษร ตัดประโยคปิด ร่างใหม่อัตโนมัติ) — ยังไม่ทำ รอเจ้าของยืนยัน
- แยกงานช่าง/พิเศษในกราฟแท่งแดชบอร์ดและ CSV สรุป · ชื่อคนทำบนการ์ดงานพิเศษ (มุมมองแอดมิน) · คำแปลอังกฤษของข้อความงานพิเศษ · เทสต์อัตโนมัติของสูตรยอดเงิน
- ข้อจำกัดเอไอ/LINE ที่ยังไม่แก้ ดูหัวข้อ 9.10 · แจ้งเตือน "ไม่มีคนรับ" รวดเดียวหลัง deploy (9.4)
