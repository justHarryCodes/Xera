import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";

/** Origin of the public image bucket (R2_PUBLIC_BASE_URL), if set. */
function mediaOrigin() {
  try {
    return process.env.R2_PUBLIC_BASE_URL ? new URL(process.env.R2_PUBLIC_BASE_URL).origin : "";
  } catch {
    return "";
  }
}

/**
 * Content Security Policy. Pages are prerendered (cacheComponents / partial prerendering), which rules
 * out per-request nonces, so scripts use the guide's "without nonces" policy. React escapes all output
 * and nothing renders raw HTML. Everything else is locked down: no framing (clickjacking), no plugins,
 * no <base> hijack, forms only post to us, images and connections only to known hosts.
 * Sample photos come from images.pexels.com; browsers upload straight to R2 with presigned URLs.
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: https://images.pexels.com ${mediaOrigin()}`.trim(),
  "font-src 'self'",
  `connect-src 'self' https://*.r2.cloudflarestorage.com${isDev ? " ws: http://localhost:*" : ""}`,
  "media-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' https://accounts.google.com",
  "frame-ancestors 'none'",
  "frame-src 'none'",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Location is used by "near me"; nothing needs the camera, microphone or payments in the browser.
  { key: "Permissions-Policy", value: "geolocation=(self), camera=(), microphone=(), payment=(), usb=(), interest-cohort=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
  ...(isDev ? [] : [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }]),
];

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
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
