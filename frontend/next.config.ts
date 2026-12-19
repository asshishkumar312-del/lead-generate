import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";
const apiBase = process.env.NEXT_PUBLIC_API_BASE ?? "";
const razorpay = "https://*.razorpay.com";

// Only our own code and Razorpay's payment window may run, send data out or open a frame.
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""} ${razorpay}`,
  `style-src 'self' 'unsafe-inline' ${razorpay}`,
  `img-src 'self' blob: data: ${razorpay}`,
  `font-src 'self' data: ${razorpay}`,
  `connect-src 'self' ${apiBase} ${isDev ? "ws: http://localhost:8160 http://127.0.0.1:8160" : ""} ${razorpay}`,
  `frame-src 'self' ${razorpay}`,
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'self'",
]
  .map((rule) => rule.replace(/ +/g, " ").trim())
  .join("; ");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "Content-Security-Policy", value: contentSecurityPolicy },
          { key: "Permissions-Policy", value: "geolocation=(self), microphone=(self), camera=()" },
        ],
      },
    ];
  },
  reactStrictMode: true,
  // The VPS release runs the small self-contained server (deploy/release.sh).
  output: process.env.BUILD_STANDALONE === "1" ? "standalone" : undefined,
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
