import type { NextConfig } from "next";

/**
 * API rejimida panel `/api/*` so‘rovlarini backendga uzatadi: brauzer uchun hammasi bitta domen
 * (sessiya cookie'si ishlaydi, CORS kerak emas, backend manzili brauzer kodiga tushmaydi).
 * Manzil faqat `.env.local` da: API_PROXY_TARGET=http://127.0.0.1:4000
 */
const apiProxyTarget = process.env.API_PROXY_TARGET?.trim().replace(/\/+$/, "");

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  async rewrites() {
    return apiProxyTarget ? [{ source: "/api/:path*", destination: `${apiProxyTarget}/api/:path*` }] : [];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
