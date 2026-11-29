#!/usr/bin/env bash
# อัปเดตเว็บบนเซิร์ฟเวอร์เป็นโค้ดล่าสุด: sudo bash /opt/guru-service/deploy/ubuntu/update.sh
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "ต้องรันด้วย sudo"; exit 1; }
APP_DIR=${APP_DIR:-/opt/guru-service}; cd "$APP_DIR"
if [ "${SKIP_PULL:-0}" != 1 ]; then
  sudo -u guru git checkout -- frontend/public/index.html   # build ใส่เลข ?v= ลงไฟล์นี้ทุกครั้ง ถ้าไม่ย้อนก่อน git pull จะชนกัน (build ด้านล่างใส่ใหม่ให้)
  sudo -u guru git pull --ff-only
fi   # SKIP_PULL=1 = โค้ดถูกวางทับมาแล้ว (guru-deploy-apply / push-update.ps1)
# ระหว่าง build (1-2 นาที) index.html ต้องชี้ไฟล์ js/css ที่อยู่บนเครื่องจริงตอนนี้ — ห้ามชี้เลข ?v= เก่าจาก git
# (เคยย้อนเป็นเลขของ 18 พ.ย. → เบราว์เซอร์/Cloudflare ที่จำไฟล์เก่าไว้ 1 ปี แสดงหน้าเว็บเก่า "เซอร์วิส")
sudo -u guru node tools/stamp-version.mjs >/dev/null
PRE_V=$(grep -o 'app\.js?v=[0-9]*' frontend/public/index.html | head -1 | grep -o '[0-9]*$' || echo 0)   # เลขนี้ชี้ไฟล์เก่า → เลขหลัง build ต้องมากกว่า
/usr/local/bin/guru-backup                       # สำรองก่อนทุกครั้ง
sudo -u guru bash -c 'cd backend && npm ci --omit=dev'
sudo -u postgres psql -v ON_ERROR_STOP=1 -q -d guru_desk -f backend/db/migrations/run-all-pending.sql >/dev/null
sudo -u postgres psql -q -d guru_desk -c "grant select, insert, update, delete on all tables in schema public to guru_app; grant usage, select on all sequences in schema public to guru_app;" >/dev/null
sudo -u guru env STAMP_AFTER="$PRE_V" bash -c 'cd frontend && npm ci && npx tsc -p tsconfig.web.json && cd .. && node tools/stamp-version.mjs && cd frontend && COOKIE_SECURE=1 BACKEND_URL=http://127.0.0.1:4000 npx next build'
# Caddy: ระหว่างรีสตาร์ทเว็บ (ไม่กี่วินาที) ให้รอเว็บกลับมาแทนการตอบ 502 ทันที
# — ถ้าตอบ 502 Cloudflare "Always Online" จะเอาหน้าเว็บเวอร์ชันเก่าที่เก็บไว้มาแสดง (หน้าตาเก่า/ข้อมูลไม่ตรง)
CF=/etc/caddy/Caddyfile
if [ -f "$CF" ] && ! grep -q 'lb_try_duration' "$CF"; then
  BAK="$CF.bak-$(date +%Y%m%d%H%M%S)"; cp "$CF" "$BAK"
  sed -i 's|^\(\s*\)reverse_proxy 127.0.0.1:3000 {$|&\n\1\tlb_try_duration 30s\n\1\tlb_try_interval 250ms|' "$CF"
  if caddy validate --config "$CF" --adapter caddyfile >/dev/null 2>&1; then systemctl reload caddy; echo "Caddy: รอเว็บระหว่างรีสตาร์ทแล้ว"; else cp "$BAK" "$CF"; echo "Caddy: ตั้งค่าไม่ผ่าน คืนค่าเดิม"; fi
fi
systemctl restart guru-api guru-web
# รอจนเว็บตอบได้จริงก่อนจบ (ไม่เกิน 30 วินาที)
for i in $(seq 1 60); do curl -fsS -o /dev/null http://127.0.0.1:3000/ && break; sleep 0.5; done
echo "อัปเดตเสร็จ"
