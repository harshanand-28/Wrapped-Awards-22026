import type { NextConfig } from "next";

/**
 * Cache Components is intentionally disabled: almost every page in this app is
 * per-user and permission-checked, so request-time rendering is the correct
 * default and removes any risk of caching private ceremony data.
 */
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
];

const nextConfig: NextConfig = {
  cacheComponents: false,
  poweredByHeader: false,
  // Card fonts are read from disk at runtime; make sure they ship with the function.
  outputFileTracingIncludes: { "/api/cards/[cardId]": ["./lib/sharing/fonts/*.woff"] },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
