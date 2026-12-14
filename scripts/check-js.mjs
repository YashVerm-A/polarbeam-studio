import { readFile, readdir } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const skipDirectories = new Set([
  ".git",
  "node_modules",
  "dist",
  "_site",
  "slotwise",
  "vendor",
  "assets",
]);
const scriptExtensions = new Set([".js", ".mjs"]);
const jsonFiles = [
  "package.json",
  "lighthouserc.json",
  "public/site.webmanifest",
  ".prettierrc.json",
];

async function walk(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (skipDirectories.has(entry.name)) continue;
      files.push(...(await walk(path.join(directory, entry.name))));
    } else if (entry.isFile()) {
      files.push(path.join(directory, entry.name));
    }
  }
  return files;
}

const files = (await walk(root)).filter((file) => scriptExtensions.has(path.extname(file)));
const failures = [];

for (const file of files) {
  const relative = path.relative(root, file);
  const isModule = relative.split(path.sep)[0] === "functions";
  const result = isModule
    ? spawnSync(process.execPath, ["--input-type=module", "--check"], {
        encoding: "utf8",
        input: await readFile(file, "utf8"),
      })
    : spawnSync(process.execPath, ["--check", file], { encoding: "utf8" });
  if (result.status !== 0) {
    failures.push(`${relative}\n${result.stderr.trim()}`);
  }
}

for (const relative of jsonFiles) {
  const file = path.join(root, relative);
  try {
    JSON.parse(await readFile(file, "utf8"));
  } catch (error) {
    if (error.code !== "ENOENT") {
      failures.push(`${relative}: ${error.message}`);
    }
  }
}

if (failures.length > 0) {
  console.error("Syntax checks failed:\n");
  for (const failure of failures) console.error(failure, "\n");
  process.exit(1);
}

console.log(`Checked ${files.length} JavaScript files and ${jsonFiles.length} JSON files.`);
