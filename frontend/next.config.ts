import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // The VPS release runs the small self-contained server (deploy/release.sh).
  output: process.env.BUILD_STANDALONE === "1" ? "standalone" : undefined,
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
