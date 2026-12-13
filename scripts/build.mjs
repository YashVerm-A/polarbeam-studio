import { cp, mkdir, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import config from "../site.config.mjs";
import { findTokens, replaceTokens } from "./tokens.mjs";

const root = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const dist = path.join(root, "dist");
const publicDir = path.join(root, "public");
const copyEntries = [
  "index.html",
  "services.html",
  "404.html",
  "styles.css",
  "services.css",
  "app.js",
  "contact.js",
  "assets",
  "projects",
  "python",
  "aws",
];
const textExtensions = new Set([
  ".html",
  ".css",
  ".js",
  ".mjs",
  ".json",
  ".txt",
  ".xml",
  ".webmanifest",
  ".md",
  ".py",
  ".yaml",
  ".yml",
  ".svg",
]);

if (path.dirname(dist) !== root || path.basename(dist) !== "dist") {
  throw new Error(`Refusing to clean an unexpected output path: ${dist}`);
}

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

function isTextFile(file) {
  return textExtensions.has(path.extname(file).toLowerCase());
}

async function replaceTokensInTree(directory) {
  for (const file of await walk(directory)) {
    if (!isTextFile(file) || file.includes(`${path.sep}vendor${path.sep}`)) continue;
    const text = await readFile(file, "utf8");
    if (!text.includes("{{")) continue;
    const replaced = replaceTokens(text);
    const unresolved = findTokens(replaced);
    if (unresolved.length > 0) {
      throw new Error(
        `Unresolved token(s) in ${path.relative(root, file)}: ${unresolved.join(", ")}`,
      );
    }
    await writeFile(file, replaced);
  }
}

async function copyEntry(entry) {
  const source = path.join(root, entry);
  if (!existsSync(source)) {
    throw new Error(`Missing build input: ${entry}`);
  }
  const destination = path.join(dist, entry);
  if (entry === "assets") {
    await cp(source, destination, {
      recursive: true,
      filter: (file) => path.basename(file) !== "og-card.html",
    });
    return;
  }
  await cp(source, destination, { recursive: true });
}

async function copyPublic() {
  if (!existsSync(publicDir)) return;
  for (const entry of await readdir(publicDir)) {
    await cp(path.join(publicDir, entry), path.join(dist, entry), { recursive: true });
  }
}

async function generateSitemap() {
  const pages = (await walk(dist)).filter((file) => {
    const relative = path.relative(dist, file);
    return (
      file.endsWith(".html") && relative !== "404.html" && !relative.startsWith(`assets${path.sep}`)
    );
  });

  const urls = [];
  for (const file of pages) {
    const relative = path.relative(dist, file).split(path.sep).join("/");
    const source = path.join(root, relative);
    const lastmod = (await stat(source)).mtime.toISOString().slice(0, 10);
    let locPath = relative;
    if (relative === "index.html") {
      locPath = "";
    } else if (relative.endsWith("index.html")) {
      locPath = relative.replace(/index\.html$/, "");
      if (!locPath.endsWith("/")) locPath += "/";
    }
    const loc = locPath ? `${config.siteUrl}/${locPath}` : `${config.siteUrl}/`;
    urls.push(`  <url>\n    <loc>${loc}</loc>\n    <lastmod>${lastmod}</lastmod>\n  </url>`);
  }

  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`;
  await writeFile(path.join(dist, "sitemap.xml"), sitemap);
  return urls.length;
}

async function validateOutput() {
  for (const required of ["index.html", "services.html", "404.html", "sitemap.xml", "_headers"]) {
    if (!existsSync(path.join(dist, required))) {
      throw new Error(`Build output is missing ${required}`);
    }
  }

  for (const file of await walk(dist)) {
    if (!isTextFile(file) || file.includes(`${path.sep}vendor${path.sep}`)) continue;
    const text = await readFile(file, "utf8");
    const unresolved = findTokens(text);
    if (unresolved.length > 0) {
      throw new Error(
        `Build output still contains ${unresolved.join(", ")} in ${path.relative(root, file)}`,
      );
    }
  }
}

await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });

for (const entry of copyEntries) {
  await copyEntry(entry);
}
await copyPublic();
await replaceTokensInTree(dist);
const sitemapPages = await generateSitemap();
await validateOutput();

const htmlPages = (await walk(dist)).filter((file) => file.endsWith(".html")).length;
console.log(`Built ${htmlPages} HTML pages and ${sitemapPages} sitemap URLs into dist/.`);
