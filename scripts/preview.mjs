import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const dist = path.join(root, "dist");
const port = Number.parseInt(process.env.PORT || "4173", 10);

const mimeTypes = new Map([
  [".html", "text/html; charset=utf-8"],
  [".css", "text/css; charset=utf-8"],
  [".js", "text/javascript; charset=utf-8"],
  [".mjs", "text/javascript; charset=utf-8"],
  [".json", "application/json; charset=utf-8"],
  [".webmanifest", "application/manifest+json; charset=utf-8"],
  [".xml", "application/xml; charset=utf-8"],
  [".txt", "text/plain; charset=utf-8"],
  [".md", "text/markdown; charset=utf-8"],
  [".svg", "image/svg+xml"],
  [".png", "image/png"],
  [".jpg", "image/jpeg"],
  [".jpeg", "image/jpeg"],
  [".webp", "image/webp"],
  [".ico", "image/x-icon"],
  [".wasm", "application/wasm"],
  [".onnx", "application/octet-stream"],
  [".py", "text/plain; charset=utf-8"],
  [".yaml", "text/yaml; charset=utf-8"],
  [".yml", "text/yaml; charset=utf-8"],
]);

async function loadHeaderRules() {
  try {
    const text = await readFile(path.join(dist, "_headers"), "utf8");
    const rules = [];
    let current = null;
    for (const line of text.split(/\r?\n/)) {
      if (!line.trim() || line.trimStart().startsWith("#")) continue;
      if (!/^\s/.test(line)) {
        current = { pattern: line.trim(), headers: {} };
        rules.push(current);
        continue;
      }
      if (!current) continue;
      const colon = line.indexOf(":");
      if (colon === -1) continue;
      current.headers[line.slice(0, colon).trim()] = line.slice(colon + 1).trim();
    }
    return rules;
  } catch {
    return [];
  }
}

function globToRegExp(pattern) {
  const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*");
  return new RegExp(`^${escaped}$`);
}

function headersFor(rules, pathname) {
  const headers = { "Cache-Control": "no-cache" };
  for (const rule of rules) {
    if (globToRegExp(rule.pattern).test(pathname)) {
      Object.assign(headers, rule.headers);
    }
  }
  return headers;
}

async function resolveFile(requestPath) {
  const decoded = decodeURIComponent(requestPath.split("?")[0]);
  if (decoded.includes("\0")) return null;
  let relative = decoded.startsWith("/") ? decoded.slice(1) : decoded;
  let candidate = path.resolve(dist, relative);
  if (candidate !== dist && !candidate.startsWith(`${dist}${path.sep}`)) return null;

  let info = await stat(candidate).catch(() => null);
  if (info?.isDirectory()) {
    candidate = path.join(candidate, "index.html");
    info = await stat(candidate).catch(() => null);
  }
  if (info?.isFile()) return candidate;

  if (!path.extname(candidate)) {
    const htmlCandidate = `${candidate}.html`;
    info = await stat(htmlCandidate).catch(() => null);
    if (info?.isFile()) return htmlCandidate;

    const indexCandidate = path.join(candidate, "index.html");
    info = await stat(indexCandidate).catch(() => null);
    if (info?.isFile()) return indexCandidate;
  }

  return null;
}

const rules = await loadHeaderRules();
const server = createServer(async (request, response) => {
  if (!["GET", "HEAD"].includes(request.method || "")) {
    response.writeHead(405, { Allow: "GET, HEAD" });
    response.end("Method not allowed");
    return;
  }

  const pathname = (request.url || "/").split("?")[0];
  let file = await resolveFile(pathname);
  let status = 200;
  if (!file) {
    status = 404;
    file = path.join(dist, "404.html");
  }

  const headers = headersFor(rules, pathname);
  headers["Content-Type"] =
    mimeTypes.get(path.extname(file).toLowerCase()) || "application/octet-stream";

  const body = await readFile(file);
  headers["Content-Length"] = String(body.length);
  response.writeHead(status, headers);
  if (request.method === "HEAD") {
    response.end();
  } else {
    response.end(body);
  }
});

server.listen(port, "127.0.0.1", () => {
  console.log(`Previewing dist/ at http://127.0.0.1:${port}`);
});

process.on("SIGINT", () => {
  server.close(() => process.exit(0));
});
