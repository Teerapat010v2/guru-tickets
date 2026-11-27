import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // ไฟล์ในเครื่องมือ (หน้า ฉัน) ไฟล์ละไม่เกิน 50 MB ส่งเป็น base64 ผ่าน /api — ให้ตัวส่งต่อรับคำขอใหญ่ได้ครบ (ค่าเริ่มต้น 10 MB)
  experimental: { proxyClientMaxBodySize: "80mb" },
  // หน้าแรกคือแอปใน public/index.html · เบราว์เซอร์เรียก /api ที่พอร์ต 3000 เดียว แล้วส่งต่อไปยัง backend ที่พอร์ต 4000
  // ใน Docker ตั้ง BACKEND_URL=http://backend:4000 (ชื่อ service ใน infrastructure/docker-compose.yml)
  // หัวความปลอดภัยทุกหน้า · กล้อง/ไมโครโฟน/ตำแหน่ง ใช้ได้เฉพาะหน้าเราเอง (สแกน QR, พูดแทนพิมพ์, GPS ช่าง)
  // HSTS ใส่เมื่อตั้ง COOKIE_SECURE=1 ตอนบิลด์ (เว็บเปิดผ่าน HTTPS แล้วเท่านั้น ไม่งั้นเบราว์เซอร์จะไม่ยอมเข้าแบบ http)
  // shortcut: ยังไม่มี Content-Security-Policy เพราะหน้าเว็บใช้ onclick ในตัวหนังสือ (inline) จำนวนมาก — ใส่ได้เมื่อย้ายไปผูกเหตุการณ์ในสคริปต์
  async headers() {
    const h = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Referrer-Policy", value: "same-origin" },
      { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=(self)" },
    ];
    if (process.env.COOKIE_SECURE === "1") h.push({ key: "Strict-Transport-Security", value: "max-age=15552000" });
    // ไฟล์สคริปต์/สไตล์มีเลข ?v= เปลี่ยนทุกครั้งที่แก้ (index.html) จึงเก็บในเบราว์เซอร์ได้ยาวและไม่ต้องถามเซิร์ฟเวอร์ซ้ำ (เดิมถามทุกไฟล์ทุกครั้งที่เปิดหน้า) · รูป/ไลบรารีไม่มีเลขเวอร์ชัน เก็บ 1 วัน
    const cache = (source: string, value: string) => ({ source, headers: [{ key: "Cache-Control", value }] });
    return [{ source: "/:path*", headers: h },
      cache("/js/:path*", "public, max-age=31536000, immutable"), cache("/css/:path*", "public, max-age=31536000, immutable"),
      cache("/img/:path*", "public, max-age=86400"), cache("/vendor/:path*", "public, max-age=86400")];
  },
  async rewrites() {
    const backend = process.env.BACKEND_URL || "http://localhost:4000";
    return [
      { source: "/", destination: "/index.html" },
      { source: "/api/:path*", destination: `${backend}/api/:path*` },
    ];
  },
};

export default nextConfig;
