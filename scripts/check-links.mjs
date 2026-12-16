import { readFile, readdir, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import config from "../site.config.mjs";

const root = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const dist = path.join(root, "dist");
const siteOrigin = new URL(config.siteUrl).origin;
const publicPhonePattern = /href\s*=\s*["']tel:|["']telephone["']\s*:/i;
const externalHosts = new Set();
const problems = [];
let checked = 0;
let anchors = 0;

async function walk(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await walk(fullPath)));
    } else if (entry.isFile()) {
      files.push(fullPath);
    }
  }
  return files;
}

function extractAttributes(html) {
  const values = [];
  const pattern = /\b(?:href|src)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi;
  let match;
  while ((match = pattern.exec(html))) {
    values.push(match[1] ?? match[2] ?? match[3]);
  }
  return values;
}

async function fileAt(candidate) {
  const info = await stat(candidate).catch(() => null);
  return info?.isFile() ? candidate : null;
}

async function resolveTarget(sourceFile, value) {
  const hashIndex = value.indexOf("#");
  let rawPath = hashIndex === -1 ? value : value.slice(0, hashIndex);
  const rawHash = hashIndex === -1 ? "" : value.slice(hashIndex + 1);
  const hash = rawHash ? decodeURIComponent(rawHash) : "";

  const queryIndex = rawPath.indexOf("?");
  if (queryIndex !== -1) rawPath = rawPath.slice(0, queryIndex);

  if (/^https?:\/\//i.test(rawPath)) {
    const url = new URL(rawPath);
    if (url.origin !== siteOrigin) {
      externalHosts.add(url.origin);
      return null;
    }
    return { target: sourceFile };
  }

  const sourceRelative = path.relative(dist, sourceFile).split(path.sep).join("/");
  const sourceDir = path.posix.dirname(sourceRelative);

  let relative;
  if (!rawPath) {
    relative = sourceRelative;
  } else if (rawPath.startsWith("/")) {
    relative = rawPath.slice(1);
  } else {
    relative = path.posix.join(sourceDir, rawPath);
  }

  relative = path.posix.normalize(decodeURIComponent(relative));
  if (relative.startsWith("../") || relative === "..") {
    return { error: "path escapes dist" };
  }

  let candidate = path.resolve(dist, relative || "index.html");
  if (relative.endsWith("/")) candidate = path.join(candidate, "index.html");

  let target = await fileAt(candidate);
  if (!target && !path.extname(candidate)) {
    target = await fileAt(`${candidate}.html`);
  }
  if (!target && !path.extname(candidate)) {
    target = await fileAt(path.join(candidate, "index.html"));
  }

  if (!target) {
    return { error: `missing target ${relative || value}` };
  }

  if (hash && target.endsWith(".html")) {
    const html = await readFile(target, "utf8");
    const escaped = hash.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const hasAnchor = new RegExp(`\\b(?:id|name)\\s*=\\s*["']${escaped}["']`).test(html);
    if (!hasAnchor) {
      return { error: `missing anchor #${hash} in ${path.relative(dist, target)}` };
    }
    anchors += 1;
  }

  return { target };
}

const htmlFiles = (await walk(dist)).filter((file) => file.endsWith(".html"));

for (const file of htmlFiles) {
  const html = await readFile(file, "utf8");
  if (publicPhonePattern.test(html)) {
    problems.push(`${path.relative(dist, file)} still contains a public phone link`);
  }
  for (const rawValue of extractAttributes(html)) {
    const value = rawValue.trim();
    if (!value || value === "#" || /^(?:mailto|tel|javascript|data|blob|about):/i.test(value)) {
      continue;
    }

    checked += 1;
    const result = await resolveTarget(file, value);
    if (result?.error) {
      problems.push(`${path.relative(dist, file)} → ${value} (${result.error})`);
    }
  }
}

if (problems.length > 0) {
  console.error(`Broken internal links (${problems.length}):\n`);
  for (const problem of problems) console.error(`  ${problem}`);
  process.exit(1);
}

console.log(
  `Checked ${checked} internal links across ${htmlFiles.length} pages; ${anchors} anchors resolved.`,
);
console.log(`External hosts left untouched: ${[...externalHosts].sort().join(", ")}`);
