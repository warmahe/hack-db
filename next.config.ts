// next.config.ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false, // Disables the bottom-left "N" development indicator completely
  allowedDevOrigins: ['10.10.46.85', 'localhost', '127.0.0.1', '*.lhr.life', '*.pinggy.link', '*.localtunnel.me'],
};

export default nextConfig;