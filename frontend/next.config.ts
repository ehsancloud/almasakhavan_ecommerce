import type { NextConfig } from "next";

// Same-origin share mode: the browser calls relative `/api/v1/...` and
// `/media/...` (empty NEXT_PUBLIC_API_BASE_URL / NEXT_PUBLIC_MEDIA_BASE_URL),
// so one build works on localhost:3000, the Tailscale share proxy
// (:8080, share-proxy.mjs), and a real domain. These rewrites make the
// direct :3000 entry point route those paths to the local backend and
// MinIO; behind the share proxy they are simply never hit because the
// proxy routes /api and /media itself. Server-only env vars, never
// baked into the browser bundle.
const internalApiBase = (
  process.env.INTERNAL_API_BASE_URL ?? "http://127.0.0.1:3001"
).replace(/\/+$/, "");
const internalMediaBase = (
  process.env.INTERNAL_MEDIA_BASE_URL ?? "http://127.0.0.1:9000/almas-akhavan"
).replace(/\/+$/, "");
const sameOriginMode = !process.env.NEXT_PUBLIC_API_BASE_URL;

// Next 16 blocks image optimization for local/private IPs by default.
// Locally the media origin is MinIO on localhost:9000, so uploaded product
// images were rejected by the optimizer ("url parameter is not allowed")
// and galleries fell back to a placeholder. Allow it only when the
// configured API/media base is itself local (or same-origin share mode,
// where /media rewrites to local MinIO) — real production (public
// media domain) keeps the SSRF protection on.
const mediaBaseForImages = `${process.env.NEXT_PUBLIC_MEDIA_BASE_URL ?? ""} ${process.env.NEXT_PUBLIC_API_BASE_URL ?? ""}`;
const allowLocalImageIp =
  sameOriginMode || /localhost|127\.0\.0\.1/.test(mediaBaseForImages);

const nextConfig: NextConfig = {
  async rewrites() {
    return [
      { source: "/api/:path*", destination: `${internalApiBase}/api/:path*` },
      { source: "/media/:path*", destination: `${internalMediaBase}/:path*` },
    ];
  },
  images: {
    dangerouslyAllowLocalIP: allowLocalImageIp,
    // Backend/MinIO media (live mode); product images may be served from the API origin.
    remotePatterns: [
      { protocol: "http", hostname: "localhost", port: "3001" },
      { protocol: "http", hostname: "localhost", port: "9000" },
      { protocol: "http", hostname: "127.0.0.1", port: "3001" },
      { protocol: "http", hostname: "127.0.0.1", port: "9000" },
      { protocol: "https", hostname: "almasakhavan.ir" },
      { protocol: "https", hostname: "**.almasakhavan.ir" },
    ],
  },
  cacheComponents: true,
  partialPrefetching: true,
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
