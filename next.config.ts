import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";

/*
 * The status page calls three read-only API endpoints through same-origin
 * rewrites, so the browser never needs CORS and the API URL stays a
 * server-side setting (SENTINEL_API_URL, no NEXT_PUBLIC_ prefix).
 * Only these paths are forwarded; ingestion is not reachable through here.
 */
function apiBase(): string | null {
  const raw = (process.env.SENTINEL_API_URL ?? "").trim().replace(/\/+$/, "");
  if (!raw) return null;
  try {
    const u = new URL(raw);
    const local = u.hostname === "localhost" || u.hostname === "127.0.0.1";
    if (u.protocol !== "https:" && !local) {
      console.warn("SENTINEL_API_URL must use https; status checks disabled.");
      return null;
    }
    return u.origin;
  } catch {
    console.warn("SENTINEL_API_URL is not a valid URL; status checks disabled.");
    return null;
  }
}

function supabaseOrigins(): string[] {
  try {
    const u = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "");
    return [u.origin, `wss://${u.host}`];
  } catch {
    return [];
  }
}

const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  `connect-src 'self' ${supabaseOrigins().join(" ")}${isDev ? " ws:" : ""}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async rewrites() {
    const base = apiBase();
    if (!base) return [];
    return [
      { source: "/sentinel-api/health", destination: `${base}/health` },
      { source: "/sentinel-api/health/ready", destination: `${base}/health/ready` },
      { source: "/sentinel-api/model/info", destination: `${base}/api/v1/model/info` },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
