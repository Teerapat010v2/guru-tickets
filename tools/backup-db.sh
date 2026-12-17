#!/bin/bash
# สำรองฐานข้อมูลรายวัน (รันบนเซิร์ฟเวอร์ด้วย root จาก cron) · เก็บ 14 วัน · ตรวจว่าไฟล์เปิดอ่านได้ก่อนนับว่าสำเร็จ
# ใช้: sudo /opt/guru-service/tools/backup-db.sh   (ตั้งค่าได้ด้วย DB= DIR= KEEP=)
set -euo pipefail
DB=${DB:-guru_desk}; DIR=${DIR:-/var/backups/guru}; KEEP=${KEEP:-14}
mkdir -p "$DIR"; chmod 700 "$DIR"
f="$DIR/guru-db-$(date +%Y%m%d-%H%M).dump"
trap 'rm -f "$f.part"' EXIT
sudo -u postgres pg_dump -Fc "$DB" > "$f.part"
pg_restore -l "$f.part" > /dev/null          # เปิดไม่ได้ = ไฟล์เสีย → สคริปต์หยุด ไม่ลบของเก่า
chmod 600 "$f.part"; mv "$f.part" "$f"
find "$DIR" -name 'guru-db-*.dump' -mtime +"$KEEP" -delete
echo "backup ok: $f ($(du -h "$f" | cut -f1)), kept $(ls "$DIR"/guru-db-*.dump | wc -l) files"
