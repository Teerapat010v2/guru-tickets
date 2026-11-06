# คำสั่งสำหรับ Claude บนเซิร์ฟเวอร์ Ubuntu (เครื่องทดสอบ 192.168.78.222)

วางข้อความในกรอบด้านล่างให้ Claude ที่รันบนเซิร์ฟเวอร์ ทั้งก้อน

---

ติดตั้ง Guru IT Service Desk บนเครื่อง Ubuntu นี้ (เครื่องทดสอบ ยังไม่มีข้อมูลจริง) แบบไม่ใช้ Docker โดยเก็บโปรเจกต์ไว้ที่ `/opt/guru-service`

ข้อมูลที่ต้องรู้:
- ที่อยู่เข้าเว็บ (SITE) = `192.168.78.222` ยังไม่มีโดเมน ใช้ HTTPS ใบรับรองภายในของ Caddy (`tls internal`)
- repo: `https://github.com/GuruITGit/helpdesk.git` (private) ถ้าต้องใช้ token ให้ถามฉัน อย่าเดา และห้ามพิมพ์ token/รหัสผ่านซ้ำลงในผลลัพธ์หรือไฟล์ที่ commit
- สคริปต์ติดตั้งอยู่ที่ `deploy/ubuntu/setup.sh` (ถ้ายังไม่อยู่ใน repo ที่ clone ได้ ฉันจะ scp ไปไว้ที่ `~/ubuntu-deploy/` ให้ ให้ใช้ไฟล์ตรงนั้นแทน) อ่านสคริปต์ทั้งหมดก่อนรัน และ `README.md` ในโฟลเดอร์เดียวกัน

ขั้นตอน:
1. ตรวจเครื่อง: `lsb_release -a`, `df -h /`, `free -m`, `hostname -I`, พอร์ต 80/443/3000/4000/5432 ว่าง (`ss -ltnp`) ถ้ามีโปรแกรมอื่นใช้อยู่ ให้หยุดและรายงาน อย่าฆ่า process ของคนอื่น
2. รัน `sudo SITE=192.168.78.222 REPO_URL=<repo> bash setup.sh` (ค่าเริ่มต้นติดตั้งที่ `/opt/guru-service`) ถ้าสคริปต์ล้ม แก้สาเหตุแล้วรันซ้ำได้ (รันซ้ำปลอดภัย) ถ้าต้องแก้สคริปต์ ให้แก้ในไฟล์แล้วบอกฉันว่าแก้อะไร เพื่อเอากลับไปใส่ใน repo
3. ตรวจผล:
   - `systemctl is-active postgresql guru-api guru-web caddy` ต้อง active ทั้งหมด
   - `curl -s http://127.0.0.1:4000/api/health` ได้คำตอบปกติ
   - `curl -sk https://192.168.78.222/` ได้ HTML ของแอป และ `curl -sk https://192.168.78.222/api/health` ผ่าน
   - `journalctl -u guru-api -n 50 --no-pager` ไม่มี error `migration_needed`/ต่อฐานข้อมูลไม่ได้
   - `sudo -u postgres psql -d guru_desk -c '\dt'` มีตารางครบ รวม `expense_claims`, `tools`, `audit_log`
4. สร้างผู้ใช้แอดมินสำหรับทดสอบ: `cd /opt/guru-service/backend && sudo -u guru node --env-file=.env scripts/create-user.ts` (ดูวิธีใช้ในสคริปต์ก่อน) ให้ฉันเป็นคนตั้งรหัสผ่านเอง อย่าเก็บรหัสผ่านไว้ในไฟล์หรือพิมพ์ซ้ำ
5. ส่งไฟล์ root cert ให้ฉัน: `sudo cp /var/lib/caddy/.local/share/caddy/pki/authorities/local/root.crt ~/guru-root.crt && sudo chown $USER ~/guru-root.crt` แล้วบอกวิธีดึงไฟล์ (`scp guruit@192.168.78.222:guru-root.crt .`)
6. ตั้งเวลาสำรองไว้แล้วโดยสคริปต์ (`/etc/cron.d/guru-backup`) ลองรัน `sudo guru-backup` หนึ่งครั้งและยืนยันว่ามีไฟล์ใน `/var/backups/guru`

กฎ:
- ห้ามแตะ/ลบอะไรนอก `/opt/guru-service`, `/etc/systemd/system/guru-*`, `/etc/caddy/Caddyfile`, `/etc/cron.d/guru-backup`, `/usr/local/bin/guru-backup` และฐานข้อมูล `guru_desk` ถ้าเครื่องมีบริการอื่นอยู่ก่อน ให้ถามก่อน
- ห้าม `dropdb`, `rm -rf` โฟลเดอร์ข้อมูล หรือแก้ไฟล์ตั้งค่าระบบอื่น โดยไม่ถามฉัน
- ค่า SMTP/LINE ใน `/opt/guru-service/backend/.env` ปล่อยว่างไว้ก่อน ฉันจะเติมเอง
- เมื่อเสร็จ รายงานเป็นภาษาไทยสั้น ๆ: อะไรผ่าน อะไรไม่ผ่าน สถานะแต่ละบริการ และสิ่งที่ฉันต้องทำต่อ (ติดตั้ง cert บนเครื่องผู้ใช้, เติม SMTP/LINE, ย้ายข้อมูลจาก Supabase ด้วย `DUMP=`)
