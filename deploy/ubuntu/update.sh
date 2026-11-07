#!/usr/bin/env bash
# อัปเดตเว็บบนเซิร์ฟเวอร์เป็นโค้ดล่าสุด: sudo bash /opt/guru-service/deploy/ubuntu/update.sh
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "ต้องรันด้วย sudo"; exit 1; }
APP_DIR=${APP_DIR:-/opt/guru-service}; cd "$APP_DIR"
/usr/local/bin/guru-backup                       # สำรองก่อนทุกครั้ง
sudo -u guru git checkout -- frontend/public/index.html   # build ใส่เลข ?v= ลงไฟล์นี้ทุกครั้ง ถ้าไม่ย้อนก่อน git pull จะชนกัน (build ด้านล่างใส่ใหม่ให้)
if [ "${SKIP_PULL:-0}" != 1 ]; then sudo -u guru git pull --ff-only; fi   # SKIP_PULL=1 = โค้ดถูกวางทับมาแล้ว (ใช้กับ push-update.ps1 ตอนยังไม่ได้ตั้ง git บนเครื่องนี้)
sudo -u guru bash -c 'cd backend && npm ci --omit=dev'
sudo -u postgres psql -v ON_ERROR_STOP=1 -q -d guru_desk -f backend/db/migrations/run-all-pending.sql >/dev/null
sudo -u postgres psql -q -d guru_desk -c "grant select, insert, update, delete on all tables in schema public to guru_app; grant usage, select on all sequences in schema public to guru_app;" >/dev/null
sudo -u guru bash -c 'cd frontend && npm ci && npx tsc -p tsconfig.web.json && cd .. && node tools/stamp-version.mjs && cd frontend && COOKIE_SECURE=1 BACKEND_URL=http://127.0.0.1:4000 npx next build'
systemctl restart guru-api guru-web
echo "อัปเดตเสร็จ"
