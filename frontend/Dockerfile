# หน้าเว็บ Guru IT Service Desk · build จากรากโปรเจกต์: npm run docker:up (ดู infrastructure/docker-compose.yml)
FROM node:24-alpine AS build
WORKDIR /app
COPY frontend/package*.json frontend/
RUN cd frontend && npm ci
COPY frontend/ frontend/
COPY tools/ tools/
RUN cd frontend && npx tsc -p tsconfig.web.json
RUN node tools/stamp-version.mjs
# rewrites ของ next.config.ts ถูกอ่านตอน build จึงต้องรู้ที่อยู่ backend ตั้งแต่ขั้นนี้
ARG BACKEND_URL=http://backend:4000
ENV BACKEND_URL=$BACKEND_URL
RUN cd frontend && npx next build

FROM node:24-alpine
WORKDIR /app
ARG BACKEND_URL=http://backend:4000
ENV NODE_ENV=production BACKEND_URL=$BACKEND_URL
COPY --from=build /app/frontend ./
EXPOSE 3000
CMD ["npx", "next", "start", "-p", "3000"]
