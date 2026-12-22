import http from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import { extname, join, resolve } from "node:path";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".wasm": "application/wasm",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".woff2": "font/woff2",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
};

export async function startStaticServer(rootDir, port = 0) {
  const absRoot = resolve(rootDir);
  const server = http.createServer((req, res) => {
    const cleanUrl = (req.url || "/").split("?")[0];
    let rel = cleanUrl === "/" ? "/index.html" : cleanUrl;
    if (rel.endsWith("/")) rel += "index.html";
    const filePath = resolve(absRoot, "." + rel);
    if (!filePath.startsWith(absRoot) || !existsSync(filePath) || statSync(filePath).isDirectory()) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not found");
      return;
    }
    const ext = extname(filePath).toLowerCase();
    res.writeHead(200, {
      "Content-Type": MIME[ext] || "application/octet-stream",
      "Cache-Control": "no-store",
    });
    res.end(readFileSync(filePath));
  });

  await new Promise((r) => server.listen(port, "127.0.0.1", r));
  const { port: actualPort } = server.address();
  return {
    baseUrl: `http://127.0.0.1:${actualPort}/`,
    close: () => new Promise((r) => server.close(r)),
  };
}
