#!/usr/bin/env bash
# ติดตั้ง Guru IT Service Desk บน Ubuntu 22.04/24.04 แบบไม่ใช้ Docker (Node + PostgreSQL + Caddy + systemd)
# รันด้วย root ครั้งเดียว รันซ้ำได้ปลอดภัย (ไม่ทับ .env และไม่ล้างฐานข้อมูล)
#
#   sudo SITE=192.168.1.50 REPO_URL=https://<token>@github.com/GuruITGit/helpdesk.git bash setup.sh
#
# ตัวแปร:  SITE      ที่อยู่ที่ผู้ใช้เปิดเว็บ (IP / ชื่อเครื่องใน LAN / โดเมน) — ถ้าไม่ใส่ใช้ IP แรกของเครื่อง
#          REPO_URL  ที่ clone โค้ด (ถ้าก๊อปโฟลเดอร์มาไว้ที่ $APP_DIR เองแล้ว ไม่ต้องใส่)
#          BRANCH    ค่าเริ่มต้น main
#          APP_DIR   โฟลเดอร์ติดตั้ง ค่าเริ่มต้น /opt/guru-service
#          DUMP      ไฟล์ .dump จาก export-from-supabase.sh — ใส่แล้วจะกู้ข้อมูลเดิมทั้งหมด (ใช้ตอนฐานยังว่างเท่านั้น)
#          PUBLIC_TLS=1  ใช้โดเมนจริงที่ชี้มาที่เซิร์ฟเวอร์ (Let's Encrypt) แทนใบรับรองภายใน
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "ต้องรันด้วย sudo/root"; exit 1; }

APP_DIR=${APP_DIR:-/opt/guru-service}; APP_USER=guru; BRANCH=${BRANCH:-main}
SITE=${SITE:-$(hostname -I | awk '{print $1}')}
[ -n "$SITE" ] || { echo "หา IP ของเครื่องไม่เจอ — ใส่ SITE=... เอง"; exit 1; }
export DEBIAN_FRONTEND=noninteractive

echo "== 1/7 ติดตั้งแพ็กเกจ"
apt-get update -y
apt-get install -y curl ca-certificates gnupg git openssl postgresql postgresql-contrib debian-keyring debian-archive-keyring apt-transport-https
if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 22 ]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y nodejs
fi
if ! command -v caddy >/dev/null; then
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' > /etc/apt/sources.list.d/caddy-stable.list
  apt-get update -y && apt-get install -y caddy
fi

echo "== 2/7 ผู้ใช้ระบบและโค้ด"
id "$APP_USER" >/dev/null 2>&1 || useradd --system --create-home --home-dir /home/$APP_USER --shell /usr/sbin/nologin "$APP_USER"
if [ ! -d "$APP_DIR/backend" ]; then
  [ -n "${REPO_URL:-}" ] || { echo "ยังไม่มีโค้ดที่ $APP_DIR — ใส่ REPO_URL=... หรือก๊อปโฟลเดอร์โปรเจกต์มาไว้ที่นั่น"; exit 1; }
  git clone --branch "$BRANCH" "$REPO_URL" "$APP_DIR"
fi
chown -R "$APP_USER":"$APP_USER" "$APP_DIR"

echo "== 3/7 ฐานข้อมูล PostgreSQL"
PSQL="sudo -u postgres psql -v ON_ERROR_STOP=1 -qAt"
ENV_FILE=$APP_DIR/backend/.env
APP_PW=""
if [ -f "$ENV_FILE" ]; then APP_PW=$(grep -oP '^DATABASE_URL=postgres://guru_app:\K[^@]+' "$ENV_FILE" || true); fi
APP_PW=${APP_PW:-$(openssl rand -hex 16)}
if [ "$($PSQL -c "select count(*) from pg_roles where rolname='guru_app'")" = 0 ]; then
  $PSQL -c "create role guru_app login password '$APP_PW'"
else
  $PSQL -c "alter role guru_app with login password '$APP_PW'"
fi
FRESH=0
if [ "$($PSQL -c "select count(*) from pg_database where datname='guru_desk'")" = 0 ]; then
  sudo -u postgres createdb guru_desk; FRESH=1
fi
if [ "$FRESH" = 1 ] && [ -n "${DUMP:-}" ]; then
  echo "   กู้ข้อมูลจาก $DUMP"
  [ -f "$DUMP" ] || { echo "ไม่พบไฟล์ $DUMP"; exit 1; }
  install -m 644 "$DUMP" /tmp/guru-restore.dump
  # --no-owner/--no-privileges: ตัดเจ้าของ/สิทธิ์ของ Supabase ออก แล้วให้สิทธิ์ guru_app ใหม่ด้านล่าง
  case "$DUMP" in
    *.sql) sudo -u postgres psql -v ON_ERROR_STOP=1 -q -d guru_desk -f /tmp/guru-restore.dump >/dev/null ;;   # รูปแบบ plain (ใช้เมื่อเวอร์ชัน pg_dump ใหม่กว่า pg_restore ที่เครื่องนี้)
    *) sudo -u postgres pg_restore --no-owner --no-privileges --exit-on-error -d guru_desk /tmp/guru-restore.dump ;;
  esac
  rm -f /tmp/guru-restore.dump
elif [ "$FRESH" = 1 ]; then
  sudo -u postgres psql -v ON_ERROR_STOP=1 -q -d guru_desk -f "$APP_DIR/backend/db/schema.sql"
fi
# migration ที่ค้าง (รันซ้ำได้) + สิทธิ์ของผู้ใช้แอป: อ่าน/เขียนข้อมูลได้ สร้าง/ลบตารางไม่ได้
sudo -u postgres psql -v ON_ERROR_STOP=1 -q -d guru_desk -f "$APP_DIR/backend/db/migrations/run-all-pending.sql" >/dev/null
sudo -u postgres psql -v ON_ERROR_STOP=1 -q -d guru_desk <<SQL
grant usage on schema public to guru_app;
grant select, insert, update, delete on all tables in schema public to guru_app;
grant usage, select on all sequences in schema public to guru_app;
alter default privileges in schema public grant select, insert, update, delete on tables to guru_app;
alter default privileges in schema public grant usage, select on sequences to guru_app;
SQL
# ข้อมูลที่กู้จาก Supabase อาจเปิด Row Level Security ไว้โดยไม่มี policy → guru_app มองไม่เห็นแถวเลย · โปรเจกต์นี้ตั้งใจปิด RLS ทุกตาราง (สิทธิ์ตรวจที่ backend) จึงปิดทั้งหมดที่เปิดอยู่
sudo -u postgres psql -v ON_ERROR_STOP=1 -q -d guru_desk <<'SQL'
do $$ declare t text; begin
  for t in select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r' and c.relrowsecurity loop
    execute format('alter table public.%I disable row level security', t);
  end loop;
end $$;
SQL

echo "== 4/7 ไฟล์ตั้งค่า backend/.env"
if [ ! -f "$ENV_FILE" ]; then
  cat > "$ENV_FILE" <<ENV
DATABASE_URL=postgres://guru_app:$APP_PW@127.0.0.1:5432/guru_desk
PORT=4000
APP_URL=https://$SITE
COOKIE_SECURE=1
TRUST_PROXY=1
# คัดลอกค่า SMTP_* / MAIL_FROM / LINE_* มาจาก Render (Environment) แล้วเติมตรงนี้ จากนั้น: systemctl restart guru-api
SMTP_HOST=
SMTP_PORT=
SMTP_USER=
SMTP_PASS=
MAIL_FROM=
LINE_CHANNEL_SECRET=
LINE_CHANNEL_TOKEN=
LINE_OA_ID=
ENV
  chown "$APP_USER":"$APP_USER" "$ENV_FILE"; chmod 600 "$ENV_FILE"
  echo "   สร้าง $ENV_FILE แล้ว — อย่าลืมเติมค่า SMTP/LINE"
else
  echo "   มี .env อยู่แล้ว ไม่แตะ"
fi

echo "== 5/7 ติดตั้งแพ็กเกจและ build หน้าเว็บ"
sudo -u "$APP_USER" bash -c "cd $APP_DIR/backend && npm ci --omit=dev"
sudo -u "$APP_USER" bash -c "cd $APP_DIR/frontend && npm ci && npx tsc -p tsconfig.web.json && cd .. && node tools/stamp-version.mjs && cd frontend && COOKIE_SECURE=1 BACKEND_URL=http://127.0.0.1:4000 npx next build"

echo "== 6/7 บริการ systemd"
cat > /etc/systemd/system/guru-api.service <<UNIT
[Unit]
Description=Guru IT Service Desk API
After=network.target postgresql.service
Requires=postgresql.service
[Service]
User=$APP_USER
WorkingDirectory=$APP_DIR/backend
Environment=NODE_ENV=production
ExecStart=/usr/bin/node --env-file=.env src/server.ts
Restart=always
RestartSec=3
[Install]
WantedBy=multi-user.target
UNIT
cat > /etc/systemd/system/guru-web.service <<UNIT
[Unit]
Description=Guru IT Service Desk Web
After=guru-api.service
[Service]
User=$APP_USER
WorkingDirectory=$APP_DIR/frontend
Environment=NODE_ENV=production
Environment=COOKIE_SECURE=1
Environment=BACKEND_URL=http://127.0.0.1:4000
ExecStart=/usr/bin/npx next start -p 3000 -H 127.0.0.1
Restart=always
RestartSec=3
[Install]
WantedBy=multi-user.target
UNIT
# สำรองฐานข้อมูลทุกวัน 02:30 เก็บ 14 วัน ที่ /var/backups/guru
mkdir -p /var/backups/guru; chown postgres:postgres /var/backups/guru; chmod 700 /var/backups/guru
cat > /usr/local/bin/guru-backup <<'BAK'
#!/usr/bin/env bash
set -e
f=/var/backups/guru/guru_desk-$(date +%F-%H%M).dump
sudo -u postgres pg_dump -Fc guru_desk > "$f"
find /var/backups/guru -name 'guru_desk-*.dump' -mtime +14 -delete
BAK
chmod +x /usr/local/bin/guru-backup
printf '30 2 * * * root /usr/local/bin/guru-backup\n' > /etc/cron.d/guru-backup
systemctl daemon-reload
systemctl enable guru-api guru-web
systemctl restart guru-api guru-web

echo "== 7/7 Caddy (HTTPS)"
# internal = ใบรับรองของเครื่องเอง (LAN/ไม่มีโดเมน) ต้องติดตั้ง root cert บนอุปกรณ์ผู้ใช้
if [ "${PUBLIC_TLS:-0}" = 1 ]; then TLS=""; else TLS="	tls internal"; fi
cat > /etc/caddy/Caddyfile <<CADDY
$SITE {
$TLS
	encode gzip
	reverse_proxy 127.0.0.1:3000
}
CADDY
systemctl enable caddy; systemctl restart caddy

if command -v ufw >/dev/null && ufw status | grep -q active; then ufw allow 80,443/tcp >/dev/null; fi
echo
echo "เสร็จแล้ว: https://$SITE"
[ "${PUBLIC_TLS:-0}" = 1 ] || echo "ใบรับรอง: ติดตั้งไฟล์ /var/lib/caddy/.local/share/caddy/pki/authorities/local/root.crt บนมือถือ/คอมทุกเครื่อง (ดู deploy/ubuntu/README.md)"
