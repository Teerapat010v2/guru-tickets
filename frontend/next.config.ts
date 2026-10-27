import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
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
    return [{ source: "/:path*", headers: h }];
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
