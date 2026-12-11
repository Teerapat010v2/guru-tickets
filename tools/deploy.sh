#!/usr/bin/env bash
# deploy โค้ดที่ commit ล่าสุดขึ้นเซิร์ฟเวอร์ (ใช้กุญแจ ~/.ssh/guru_deploy ไม่ต้องพิมพ์รหัส — ตั้งค่าด้วย deploy/ubuntu/setup-deploy-access.sh)
# กันทับงาน: ถ้าบนเซิร์ฟเวอร์มีไฟล์ที่ถูกแก้หลังการ build ครั้งล่าสุด จะหยุดและแสดงรายชื่อ (ต้องดึงมารวมก่อน) · FORCE=1 ข้ามการตรวจ
set -euo pipefail
SERVER=${SERVER:-guruit@192.168.78.20}
KEY=${KEY:-$HOME/.ssh/guru_deploy}
SSH=(ssh -i "$KEY" -o BatchMode=yes -o IdentitiesOnly=yes "$SERVER")
cd "$(dirname "$0")/.."

[ -z "$(git status --porcelain -- backend frontend/src frontend/public tools deploy)" ] || { echo "มีไฟล์ที่ยังไม่ได้ commit — commit ก่อน"; git status --short; exit 1; }

# commit ที่ deploy ครั้งล่าสุด เก็บใน .git (ไม่ขึ้น git) — เทียบเนื้อหาไฟล์บนเซิร์ฟเวอร์กับ commit นั้น ต่างกัน = มีคนแก้บนเซิร์ฟเวอร์
LASTF=.git/guru-last-deploy
if [ "${FORCE:-0}" != 1 ]; then
  LAST=$(cat "$LASTF" 2>/dev/null) || { echo "ไม่รู้ว่า deploy ครั้งล่าสุดคือ commit ไหน — ตั้งด้วย: git rev-parse <commit> > $LASTF"; exit 1; }
  paths=$(git -c core.quotepath=off ls-tree -r --name-only "$LAST" -- backend frontend/src frontend/public tools deploy | grep -vx 'frontend/public/index.html')
  remote=$(printf '%s\n' "$paths" | "${SSH[@]}" "cd /opt/guru-service && while read p; do if [ -f \"\$p\" ]; then echo \"\$p\"; else echo /dev/null; fi; done | git -c safe.directory='*' hash-object --stdin-paths")
  local_=$(git -c core.quotepath=off ls-tree -r "$LAST" -- $(printf '%s\n' "$paths") | awk '{print $3}')
  changed=$(paste -d' ' <(printf '%s\n' "$paths") <(printf '%s\n' "$local_") <(printf '%s\n' "$remote") | awk '$2!=$3{print $1}')
  if [ -n "$changed" ]; then echo "หยุด: ไฟล์บนเซิร์ฟเวอร์ต่างจากที่ deploy ครั้งล่าสุด ($LAST) — ดึงมารวมก่อน:"; echo "$changed"; exit 2; fi
fi

tar=$(mktemp); git -c core.autocrlf=false archive --format=tar HEAD -o "$tar"   # autocrlf ของ Windows จะส่งไฟล์เป็น CRLF แล้วตัวตรวจข้างบนเห็นว่าต่างทุกไฟล์
scp -q -i "$KEY" -o BatchMode=yes -o IdentitiesOnly=yes "$tar" "$SERVER:/tmp/guru-src.tar"; rm -f "$tar"
"${SSH[@]}" "sudo -n /usr/local/bin/guru-deploy-apply" 2>&1 | grep -vE "^npm (warn|notice)" | tail -15
git rev-parse HEAD > "$LASTF"
echo "deploy: $(git log -1 --format='%h %s')"
