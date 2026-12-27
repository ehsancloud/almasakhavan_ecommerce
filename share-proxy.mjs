#!/usr/bin/env node
/**
 * Almas Akhavan — private Tailscale share proxy.
 *
 * One URL for teammates on the tailnet, no project checkout, no
 * dependency install on their side:
 *
 *   http://100.121.47.76:8080        (or the MagicDNS name)
 *     /api/*    -> backend  127.0.0.1:3001  (path preserved)
 *     /media/*  -> MinIO    127.0.0.1:9000/almas-akhavan/*
 *     /*        -> frontend 127.0.0.1:3000
 *
 * The browser only ever talks same-origin relative URLs (empty
 * NEXT_PUBLIC_API_BASE_URL / NEXT_PUBLIC_MEDIA_BASE_URL), so cookies
 * stay first-party and login works over plain http on the tailnet
 * (backend COOKIE_SECURE=false, SameSite=lax).
 *
 * Binds the Tailscale IPv4 (100.64.0.0/10) when present so the share
 * is NOT exposed on the LAN; falls back to 0.0.0.0 with a warning.
 * Override with SHARE_BIND / SHARE_PORT. Started by
 * `./run-all.sh --share`; can also run standalone while the stack
 * is already up: `node share-proxy.mjs`.
 *
 * Dependency-free (node:http only), streams bodies both ways so
 * multipart uploads and image downloads are not buffered.
 */
import http from "node:http";
import os from "node:os";

const PORT = Number.parseInt(process.env.SHARE_PORT ?? "8080", 10) || 8080;
const FRONTEND = { host: "127.0.0.1", port: 3000 };
const BACKEND = { host: "127.0.0.1", port: 3001 };
const MINIO = { host: "127.0.0.1", port: 9000 };
const MEDIA_PREFIX = "/media/";
const MEDIA_BUCKET_PATH = "/almas-akhavan/";

function tailscaleIpv4() {
  for (const addrs of Object.values(os.networkInterfaces())) {
    for (const addr of addrs ?? []) {
      if (addr.family !== "IPv4" || addr.internal) continue;
      const [a, b] = addr.address.split(".").map(Number);
      // Tailscale CGNAT range 100.64.0.0/10
      if (a === 100 && b >= 64 && b <= 127) return addr.address;
    }
  }
  return null;
}

const bindHost = process.env.SHARE_BIND || tailscaleIpv4() || "0.0.0.0";
const magicDns = process.env.SHARE_HOSTNAME || "";

function route(url) {
  const path = url.split("?")[0];
  if (path === "/api" || path.startsWith("/api/")) {
    return { target: BACKEND, path: url, label: "backend" };
  }
  if (path.startsWith(MEDIA_PREFIX)) {
    return {
      target: MINIO,
      path: MEDIA_BUCKET_PATH + url.slice(MEDIA_PREFIX.length),
      label: "minio",
    };
  }
  return { target: FRONTEND, path: url, label: "frontend" };
}

const HOP_BY_HOP = new Set([
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
]);

function forwardHeaders(req, target) {
  const headers = {};
  for (const [key, value] of Object.entries(req.headers)) {
    if (!HOP_BY_HOP.has(key.toLowerCase())) headers[key] = value;
  }
  headers.host = req.headers.host ?? `${target.host}:${target.port}`;
  const clientIp = req.socket.remoteAddress ?? "";
  headers["x-forwarded-for"] = req.headers["x-forwarded-for"]
    ? `${req.headers["x-forwarded-for"]}, ${clientIp}`
    : clientIp;
  headers["x-forwarded-host"] = req.headers.host ?? "";
  headers["x-forwarded-proto"] = "http";
  return headers;
}

function upstreamError(res, label, err) {
  if (res.headersSent) {
    res.destroy();
    return;
  }
  res.writeHead(502, { "content-type": "text/plain; charset=utf-8" });
  res.end(
    `Almas Akhavan share proxy: ${label} is not reachable (${err.code ?? err.message}). ` +
      `Is the stack running? Start it with ./run-all.sh --share\n`,
  );
}

const server = http.createServer((req, res) => {
  const url = req.url ?? "/";
  if (url === "/__share/health") {
    res.writeHead(200, { "content-type": "application/json" });
    res.end(
      JSON.stringify({
        ok: true,
        service: "almas-akhavan share proxy",
        routes: { "/api/*": "127.0.0.1:3001", "/media/*": "127.0.0.1:9000/almas-akhavan/*", "/*": "127.0.0.1:3000" },
      }),
    );
    return;
  }

  const { target, path, label } = route(url);
  const upstream = http.request(
    {
      host: target.host,
      port: target.port,
      method: req.method,
      path,
      headers: forwardHeaders(req, target),
    },
    (upRes) => {
      const headers = {};
      for (const [key, value] of Object.entries(upRes.headers)) {
        if (!HOP_BY_HOP.has(key.toLowerCase())) headers[key] = value;
      }
      res.writeHead(upRes.statusCode ?? 502, headers);
      upRes.pipe(res);
    },
  );
  upstream.on("error", (err) => upstreamError(res, label, err));
  req.on("error", () => upstream.destroy());
  req.pipe(upstream);
});

// Dev-mode HMR / any websocket: tunnel the upgrade to the frontend
// (the app itself uses no websockets; this is only for `next dev`).
server.on("upgrade", (req, socket, head) => {
  const { target, path } = route(req.url ?? "/");
  const upstream = http.request({
    host: target.host,
    port: target.port,
    method: req.method,
    path,
    headers: { ...req.headers, host: req.headers.host ?? `${target.host}:${target.port}` },
  });
  upstream.on("upgrade", (upRes, upSocket, upHead) => {
    const lines = [`HTTP/1.1 101 ${upRes.statusMessage ?? "Switching Protocols"}`];
    for (const [key, value] of Object.entries(upRes.headers)) {
      lines.push(`${key}: ${Array.isArray(value) ? value.join(", ") : value}`);
    }
    socket.write(lines.join("\r\n") + "\r\n\r\n");
    if (upHead?.length) socket.write(upHead);
    upSocket.pipe(socket);
    socket.pipe(upSocket);
  });
  upstream.on("error", () => socket.destroy());
  if (head?.length) upstream.write(head);
  upstream.end();
});

server.on("error", (err) => {
  console.error(`share-proxy: cannot listen on ${bindHost}:${PORT} — ${err.message}`);
  if (err.code === "EADDRINUSE") {
    console.error("share-proxy: port already in use — is another share proxy running?");
  }
  process.exit(1);
});

server.listen(PORT, bindHost, () => {
  const shownHost = bindHost === "0.0.0.0" ? "<this-pc-ip>" : bindHost;
  console.log(`share-proxy: listening on ${bindHost}:${PORT}`);
  console.log(`share-proxy: team URL  http://${shownHost}:${PORT}`);
  if (magicDns) console.log(`share-proxy: team URL  http://${magicDns}:${PORT}  (MagicDNS)`);
  if (bindHost === "0.0.0.0") {
    console.log("share-proxy: WARNING no Tailscale IP found — bound to all interfaces (LAN-visible).");
  }
  console.log("share-proxy: /api -> :3001   /media -> MinIO :9000   /* -> frontend :3000");
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 1500).unref();
  });
}
