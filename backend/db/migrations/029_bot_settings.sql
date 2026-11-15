-- 029: แผงควบคุมเอไอ LINE (โหมดการตอบ) · รันด้วยบัญชี postgres รันซ้ำได้
CREATE TABLE IF NOT EXISTS bot_settings (
  id          int PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  enabled     boolean NOT NULL DEFAULT true,
  mode        text NOT NULL DEFAULT 'collect' CHECK (mode IN ('collect','greet','normal','full')),
  greet_text  text,
  updated_by  text REFERENCES users(id),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
INSERT INTO bot_settings (id) VALUES (1) ON CONFLICT DO NOTHING;
GRANT SELECT, INSERT, UPDATE ON bot_settings TO guru_app;
ALTER TABLE bot_settings DISABLE ROW LEVEL SECURITY;
