# ย้ายไปเซิร์ฟเวอร์ Ubuntu (ไม่ใช้ Docker)

เดิม: เว็บ Vercel + API Render + ฐานข้อมูล Supabase → ใหม่: เครื่องเดียว (PostgreSQL + API + เว็บ + Caddy ทำ HTTPS) จัดการด้วย systemd

## ลำดับย้าย

1. **ติดตั้งเครื่องใหม่ (ยังไม่มีข้อมูล) เพื่อทดสอบก่อน** — SSH เข้าเครื่อง แล้วรัน

   ```bash
   sudo SITE=<IP-หรือชื่อเครื่อง> REPO_URL=https://<token>@github.com/GuruITGit/helpdesk.git bash setup.sh
   ```

   ถ้ายังไม่มีไฟล์ `setup.sh` บนเครื่อง ให้ก๊อปโฟลเดอร์ `deploy/ubuntu` ขึ้นไป (`scp -r deploy/ubuntu user@เซิร์ฟเวอร์:~/`) · repo เป็น private จึงต้องใช้ token ของ GitHub (read-only) หรือก๊อปทั้งโปรเจกต์ไปไว้ที่ `/opt/guru-service` เอง
2. **เติมค่า SMTP / LINE** ใน `/opt/guru-service/backend/.env` (ค่าเดียวกับใน Render → Environment) แล้ว `sudo systemctl restart guru-api`
3. **ติดตั้งใบรับรอง** บนอุปกรณ์ผู้ใช้ (ข้อ "HTTPS ใน LAN" ด้านล่าง) แล้วเปิด `https://<SITE>` ทดสอบ
4. **วันย้ายจริง** (ก่อนย้ายให้แจ้งทุกคนหยุดใช้ชั่วคราว ไม่งั้นข้อมูลที่ทำหลัง dump จะหาย)
   - ดึงข้อมูลเดิม: `bash export-from-supabase.sh '<ลิงก์ Supabase บัญชี postgres>'` (พิมพ์ลิงก์เองในเครื่อง ไม่ต้องส่งให้ใคร)
   - ล้างฐานทดสอบแล้วกู้ใหม่: `sudo -u postgres dropdb guru_desk` แล้วรัน `setup.sh` ซ้ำพร้อม `DUMP=<ไฟล์.dump>` (ไม่ทับ `.env`)
   - รูปแนบ ไฟล์เครื่องมือ รหัสผ่าน session ทั้งหมดอยู่ในฐานข้อมูล จึงมาครบ

## หลังย้าย

- สำรอง: อัตโนมัติ 02:30 ทุกวันที่ `/var/backups/guru` (เก็บ 14 วัน) · สำรองมือ `sudo guru-backup` · **ควรก๊อปไฟล์ไปเครื่องอื่นด้วย** เพราะเครื่องเดียวพังคือข้อมูลหาย
- อัปเดตโค้ด: `sudo bash /opt/guru-service/deploy/ubuntu/update.sh` (สำรอง → ดึงโค้ด → migration → build → restart)
- ดูสถานะ/ล็อก: `systemctl status guru-api guru-web caddy` · `journalctl -u guru-api -f`
- สร้าง/รีเซ็ตผู้ใช้: `cd /opt/guru-service/backend && sudo -u guru node --env-file=.env scripts/create-user.ts` (และ `set-password.ts`)
- migration ใหม่ในอนาคต: `update.sh` รันให้เอง (ไม่ต้องใช้ migrate.cmd)

## HTTPS ใน LAN (ไม่มีโดเมน)

กล้องสแกน QR, GPS ช่าง และแจ้งเตือนเข้าเครื่อง **ใช้ได้เฉพาะ HTTPS** จึงใช้ Caddy ออกใบรับรองภายใน (`tls internal`) แล้วต้องให้เครื่องผู้ใช้เชื่อใบรับรองนี้ครั้งเดียว:

1. ดึงไฟล์ `/var/lib/caddy/.local/share/caddy/pki/authorities/local/root.crt` ออกจากเซิร์ฟเวอร์ (`sudo cp` ไปไว้ที่ที่ scp ได้)
2. Windows: ดับเบิลคลิก → Install Certificate → Local Machine → Trusted Root Certification Authorities · Android: Settings → Security → Install a certificate → CA certificate · iPhone: เปิดไฟล์ → ติดตั้งโปรไฟล์ → Settings → General → About → Certificate Trust Settings เปิดเชื่อถือ
3. IP ของเซิร์ฟเวอร์ต้องคงที่ (ตั้ง static/DHCP reservation ที่เราเตอร์) ถ้าเปลี่ยน IP ต้องรัน `setup.sh` ใหม่เพื่อออกใบรับรองใหม่

**ข้อจำกัดของ LAN:** ช่างที่ออกไปหน้างานนอกเครือข่ายจะเข้าเว็บไม่ได้ และ LINE webhook (ลูกค้าแจ้งงานทาง LINE) ต้องการที่อยู่สาธารณะ ถ้าต้องการสองอย่างนี้ ให้เลือกอย่างใดอย่างหนึ่ง: (ก) จดโดเมน ชี้ DNS มาที่ IP สาธารณะของเครื่อง เปิดพอร์ต 80/443 แล้วรัน `setup.sh` ใหม่พร้อม `SITE=โดเมน PUBLIC_TLS=1` (ได้ใบรับรอง Let's Encrypt ไม่ต้องลงใบรับรองบนเครื่องผู้ใช้) (ข) ใช้ Cloudflare Tunnel / Tailscale

หลังเปลี่ยน SITE/โดเมน อย่าลืมแก้ `APP_URL` ใน `.env` (ลิงก์ในอีเมน/LINE) และตั้ง LINE webhook ใหม่เป็น `https://<SITE>/api/line/webhook`

## ปิดของเดิม

ทดสอบครบแล้วค่อยหยุด Render/Vercel และ**อย่าลบ Supabase ทันที** เก็บไว้สำรองสัก 1–2 สัปดาห์
