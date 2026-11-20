#!/usr/bin/env bash
# ตั้งค่าครั้งเดียว: ให้เครื่อง PC deploy ได้โดยไม่ต้องพิมพ์รหัส (กุญแจ SSH + sudo เฉพาะคำสั่ง deploy)
# ใช้: sudo bash /tmp/setup-deploy-access.sh /tmp/guru_deploy.pub   (รันซ้ำได้)
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "ต้องรันด้วย sudo"; exit 1; }
PUB=${1:?ต้องระบุไฟล์กุญแจสาธารณะ}
U=guruit; H=$(getent passwd "$U" | cut -d: -f6)

# 1) กุญแจ SSH ของเครื่อง PC → authorized_keys ของ guruit (ไม่เพิ่มซ้ำ)
install -d -m 700 -o "$U" -g "$U" "$H/.ssh"
touch "$H/.ssh/authorized_keys"
grep -qxF "$(cat "$PUB")" "$H/.ssh/authorized_keys" || cat "$PUB" >> "$H/.ssh/authorized_keys"
chown "$U:$U" "$H/.ssh/authorized_keys"; chmod 600 "$H/.ssh/authorized_keys"

# 2) คำสั่ง deploy ที่ root เป็นเจ้าของ: แตกโค้ดที่ส่งมาทับ /opt/guru-service แล้วรัน update.sh (สำรอง → migration → build → restart)
cat > /usr/local/bin/guru-deploy-apply <<'EOF'
#!/usr/bin/env bash
set -euo pipefail
SRC=/tmp/guru-src.tar
[ -f "$SRC" ] || { echo "ไม่มี $SRC"; exit 1; }
tar -xf "$SRC" -C /opt/guru-service
rm -f "$SRC"
chown -R guru:guru /opt/guru-service
SKIP_PULL=1 bash /opt/guru-service/deploy/ubuntu/update.sh
EOF
chown root:root /usr/local/bin/guru-deploy-apply; chmod 755 /usr/local/bin/guru-deploy-apply

# 3) guruit รันเฉพาะคำสั่งนี้ด้วย sudo ได้โดยไม่ถามรหัส
echo "$U ALL=(root) NOPASSWD: /usr/local/bin/guru-deploy-apply" > /tmp/guru-deploy.sudoers
visudo -cf /tmp/guru-deploy.sudoers >/dev/null
install -m 440 -o root -g root /tmp/guru-deploy.sudoers /etc/sudoers.d/guru-deploy
rm -f /tmp/guru-deploy.sudoers "$PUB"
echo "ตั้งค่าเสร็จ: PC deploy ได้โดยไม่ต้องใช้รหัส"
