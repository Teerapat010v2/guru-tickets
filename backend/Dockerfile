# API ของ Guru IT Service Desk · build จากรากโปรเจกต์: npm run docker:up (ดู infrastructure/docker-compose.yml)
FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY backend/package*.json ./
RUN npm ci --omit=dev
COPY backend/ ./
EXPOSE 4000
# ค่าต่าง ๆ (DATABASE_URL, SMTP_*, LINE_*, APP_URL) มาจาก infrastructure/docker-compose.yml ไม่ใช้ไฟล์ .env ใน image
CMD ["node", "src/server.ts"]
