import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIST = path.join(ROOT, "dist");
const PORT = Number(process.env.PORT || 8125);
const HOST = process.env.HOST || "127.0.0.1";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".yml": "text/yaml; charset=utf-8",
  ".yaml": "text/yaml; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".pdf": "application/pdf",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".md": "text/markdown; charset=utf-8"
};

function resolveRequestPath(requestUrl) {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(requestUrl, "http://localhost").pathname);
  } catch (error) {
    return null;
  }

  const relative = pathname.replace(/^\/+/, "");
  const candidate = path.resolve(DIST, relative);

  if (candidate !== DIST && !candidate.startsWith(DIST + path.sep)) {
    return null;
  }

  return { candidate, pathname };
}

async function findFile(candidate, pathname) {
  const attempts = [];

  if (pathname.endsWith("/")) {
    attempts.push(path.join(candidate, "index.html"));
  } else {
    attempts.push(candidate);
    attempts.push(candidate + ".html");
    attempts.push(path.join(candidate, "index.html"));
  }

  for (const file of attempts) {
    try {
      const info = await stat(file);
      if (info.isFile()) return { file, info };
    } catch (error) {
      /* Try the next candidate. */
    }
  }

  return null;
}

const server = createServer(async (request, response) => {
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, { Allow: "GET, HEAD", "Content-Type": "text/plain; charset=utf-8" });
    response.end("Method Not Allowed");
    return;
  }

  const resolved = resolveRequestPath(request.url || "/");

  if (!resolved) {
    response.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Bad Request");
    return;
  }

  const found = await findFile(resolved.candidate, resolved.pathname);

  let file;
  let info;
  let status = 200;

  if (found) {
    file = found.file;
    info = found.info;
  } else {
    const notFound = path.join(DIST, "404.html");
    try {
      file = notFound;
      info = await stat(notFound);
      status = 404;
    } catch (error) {
      response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("Not Found");
      return;
    }
  }

  const ext = path.extname(file).toLowerCase();
  const headers = {
    "Content-Type": MIME[ext] || "application/octet-stream",
    "Content-Length": info.size,
    "Cache-Control": "no-cache",
    "X-Content-Type-Options": "nosniff"
  };

  if (ext === ".pdf") {
    headers["Content-Disposition"] = `inline; filename="${path.basename(file)}"`;
  }

  response.writeHead(status, headers);

  if (request.method === "HEAD") {
    response.end();
    return;
  }

  createReadStream(file).pipe(response);
});

server.listen(PORT, HOST, () => {
  console.log(`Local preview: http://localhost:${PORT}/`);
  console.log(`CMS (local):   http://localhost:${PORT}/admin/   (sign-in needs a deployed Git backend)`);
  console.log("Press Ctrl+C to stop.");
});

server.on("error", (error) => {
  if (error.code === "EADDRINUSE") {
    console.error(`Port ${PORT} is already in use. Try: PORT=8126 npm run preview`);
  } else {
    console.error(error.message);
  }
  process.exit(1);
});
