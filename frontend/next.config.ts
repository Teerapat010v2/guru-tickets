import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // หน้าแรกคือแอปใน public/index.html · เบราว์เซอร์เรียก /api ที่พอร์ต 3000 เดียว แล้วส่งต่อไปยัง backend ที่พอร์ต 4000
  // ใน Docker ตั้ง BACKEND_URL=http://backend:4000 (ชื่อ service ใน infrastructure/docker-compose.yml)
  async rewrites() {
    const backend = process.env.BACKEND_URL || "http://localhost:4000";
    return [
      { source: "/", destination: "/index.html" },
      { source: "/api/:path*", destination: `${backend}/api/:path*` },
    ];
  },
};

export default nextConfig;
