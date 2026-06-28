// apps/web/next.config.ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.supabase.co",  // Supabase Storage
      },
      {
        protocol: "https",
        hostname: "*.amazonaws.com", // S3
      },
    ],
  },

  env: {
    API_URL: process.env.API_URL ?? "http://localhost:3001",
    SOCKET_URL: process.env.SOCKET_URL ?? "http://localhost:3001",
  },

  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${process.env.API_URL ?? "http://localhost:3001"}/:path*`,
      },
    ];
  },
};

export default nextConfig;