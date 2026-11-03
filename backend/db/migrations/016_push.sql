-- 016: แจ้งเตือนเข้าเครื่องโดยไม่ต้องเปิดเว็บ (Web Push) — รันด้วยบัญชี postgres รันซ้ำได้
-- push_subscriptions: เครื่อง/เบราว์เซอร์ที่ผู้ใช้อนุญาตให้ส่งแจ้งเตือน (1 ผู้ใช้มีได้หลายเครื่อง)
CREATE TABLE IF NOT EXISTS push_subscriptions (
  endpoint   text PRIMARY KEY,
  user_id    text NOT NULL REFERENCES users(id),
  p256dh     text NOT NULL,
  auth       text NOT NULL,
  ua         text,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_ok_at timestamptz
);
CREATE INDEX IF NOT EXISTS push_subscriptions_user_idx ON push_subscriptions(user_id);
-- push_config: กุญแจ VAPID ของระบบ (สร้างเองครั้งแรกถ้าไม่ได้ตั้ง VAPID_PUBLIC_KEY/VAPID_PRIVATE_KEY ใน environment) มีแถวเดียว
CREATE TABLE IF NOT EXISTS push_config (
  id          int PRIMARY KEY CHECK (id = 1),
  public_key  text NOT NULL,
  private_key text NOT NULL
);
GRANT SELECT, INSERT, UPDATE, DELETE ON push_subscriptions, push_config TO guru_app;
