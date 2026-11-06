#!/usr/bin/env bash
# ดึงข้อมูลทั้งหมดจาก Supabase เป็นไฟล์ .dump (รันบนเครื่องที่มี postgresql-client เวอร์ชันเท่าหรือใหม่กว่า Supabase เช่นบนเซิร์ฟเวอร์ Ubuntu เอง)
#   sudo apt-get install -y postgresql-client
#   bash export-from-supabase.sh 'postgresql://postgres.<ref>:<รหัสผ่าน>@<host>:5432/postgres'
# ใช้ลิงก์ของบัญชี postgres (Session pooler พอร์ต 5432 / Direct) จาก Supabase → Connect · ห้ามเอารหัสผ่านใส่ไฟล์หรือ git
set -euo pipefail
[ -n "${1:-}" ] || { echo "ใส่ลิงก์เชื่อมต่อ Supabase เป็นอาร์กิวเมนต์"; exit 1; }
out=${2:-guru_desk-supabase-$(date +%F).dump}
pg_dump "$1" -Fc --no-owner --no-privileges --schema=public -f "$out"
ls -lh "$out"
echo "เสร็จ — แล้วรัน setup.sh พร้อม DUMP=$out"
