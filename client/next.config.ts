import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["**.trycloudflare.com"],

  async rewrites() {
    return [
      { source: "/api/:path*",     destination: "http://localhost:4000/api/:path*" },
      { source: "/uploads/:path*", destination: "http://localhost:4000/uploads/:path*" },
      { source: "/ws",             destination: "http://localhost:4000/ws" },
    ];
  },
};

export default nextConfig;