#!/usr/bin/env bash
# deploy โค้ดที่ commit ล่าสุดขึ้นเซิร์ฟเวอร์ (ใช้กุญแจ ~/.ssh/guru_deploy ไม่ต้องพิมพ์รหัส — ตั้งค่าด้วย deploy/ubuntu/setup-deploy-access.sh)
# กันทับงาน: ถ้าบนเซิร์ฟเวอร์มีไฟล์ที่ถูกแก้หลังการ build ครั้งล่าสุด จะหยุดและแสดงรายชื่อ (ต้องดึงมารวมก่อน) · FORCE=1 ข้ามการตรวจ
set -euo pipefail
SERVER=${SERVER:-guruit@192.168.78.20}
KEY=${KEY:-$HOME/.ssh/guru_deploy}
SSH=(ssh -i "$KEY" -o BatchMode=yes -o IdentitiesOnly=yes "$SERVER")
cd "$(dirname "$0")/.."

[ -z "$(git status --porcelain -- backend frontend/src frontend/public tools deploy)" ] || { echo "มีไฟล์ที่ยังไม่ได้ commit — commit ก่อน"; git status --short; exit 1; }

if [ "${FORCE:-0}" != 1 ]; then
  changed=$("${SSH[@]}" "cd /opt/guru-service && find backend frontend/src frontend/public/css tools -path '*/node_modules' -prune -o -type f -newer frontend/public/js/app.js -print")
  if [ -n "$changed" ]; then echo "หยุด: ไฟล์บนเซิร์ฟเวอร์ถูกแก้หลัง deploy ครั้งล่าสุด (ดึงมารวมก่อน):"; echo "$changed"; exit 2; fi
fi

tar=$(mktemp); git archive --format=tar HEAD -o "$tar"
scp -q -i "$KEY" -o BatchMode=yes -o IdentitiesOnly=yes "$tar" "$SERVER:/tmp/guru-src.tar"; rm -f "$tar"
"${SSH[@]}" "sudo -n /usr/local/bin/guru-deploy-apply" 2>&1 | grep -vE "^npm (warn|notice)" | tail -15
echo "deploy: $(git log -1 --format='%h %s')"
