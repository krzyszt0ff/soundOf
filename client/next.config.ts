import type { NextConfig } from "next";

// where the Express server lives: localhost in dev, the private Railway address in production
const API_ORIGIN = process.env.API_ORIGIN ?? "http://localhost:4000";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["**.trycloudflare.com"],

  async rewrites() {
    return [
      { source: "/api/:path*",     destination: `${API_ORIGIN}/api/:path*` },
      { source: "/uploads/:path*", destination: `${API_ORIGIN}/uploads/:path*` },
      { source: "/ws",             destination: `${API_ORIGIN}/ws` },
    ];
  },
};

export default nextConfig;