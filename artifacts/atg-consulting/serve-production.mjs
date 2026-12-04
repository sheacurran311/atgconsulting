import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, resolve, sep } from "node:path";
import { pipeline } from "node:stream";
import { fileURLToPath } from "node:url";

const publicDir = fileURLToPath(new URL("./dist/public", import.meta.url));
const marketingFamily = /^\/(?:services|seo-aeo|website-design|guides)(?:\/|$)/;
const contentTypes = new Map([
  [".html", "text/html; charset=utf-8"], [".css", "text/css; charset=utf-8"],
  [".js", "text/javascript; charset=utf-8"], [".json", "application/json"],
  [".webmanifest", "application/manifest+json"], [".txt", "text/plain; charset=utf-8"],
  [".xml", "application/xml; charset=utf-8"], [".pdf", "application/pdf"],
  [".svg", "image/svg+xml"], [".png", "image/png"], [".jpg", "image/jpeg"],
  [".jpeg", "image/jpeg"], [".webp", "image/webp"], [".ico", "image/x-icon"],
  [".woff2", "font/woff2"],
]);

async function sendFile(response, method, file, cacheControl = "no-cache") {
  const info = await stat(file).catch(error => {
    if (error.code === "ENOENT" || error.code === "ENOTDIR") return null;
    throw error;
  });
  if (!info?.isFile()) return false;

  response.writeHead(200, {
    "Cache-Control": cacheControl,
    "Content-Length": info.size,
    "Content-Type": contentTypes.get(extname(file)) ?? "application/octet-stream",
    "X-Content-Type-Options": "nosniff",
  });
  if (method === "HEAD") response.end();
  else pipeline(createReadStream(file), response, error => {
    if (error && error.code !== "ERR_STREAM_PREMATURE_CLOSE") console.error("Web asset stream failed", error);
  });
  return true;
}

async function serve(request, response) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, { Allow: "GET, HEAD" }).end();
    return;
  }

  let pathname;
  try {
    pathname = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
  } catch {
    response.writeHead(400).end();
    return;
  }

  const file = resolve(publicDir, "." + pathname);
  if (!pathname.startsWith("/") || pathname.includes("\\") || pathname.includes("\0")
      || (file !== publicDir && !file.startsWith(publicDir + sep))) {
    response.writeHead(400).end();
    return;
  }

  // /api belongs to the separate Replit API service. Never return HTML for it.
  if (!/^\/api(?:\/|$)/.test(pathname)) {
    if (extname(pathname)) {
      const cache = /^\/assets\/.+-[\w-]{8,}\.[^.]+$/.test(pathname) ? "public, max-age=31536000, immutable" : "no-cache";
      if (await sendFile(response, request.method, file, cache)) return;
    } else {
      if (await sendFile(response, request.method, resolve(file, "index.html"))) return;
      // Deep links such as /intake, /app and newly published blog posts use React.
      if (!marketingFamily.test(pathname) && await sendFile(response, request.method, resolve(publicDir, "index.html"))) return;
    }
  }
  response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" })
    .end(request.method === "HEAD" ? undefined : "Page not found.");
}

export function createProductionServer() {
  return createServer((request, response) => {
    void serve(request, response).catch(error => {
      console.error("Web request failed", error);
      if (response.headersSent) response.destroy();
      else response.writeHead(500).end();
    });
  });
}

if (import.meta.main) {
  createProductionServer().listen(Number(process.env.PORT || 21956), "0.0.0.0");
}
