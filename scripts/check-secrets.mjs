import { execFileSync } from "node:child_process";
import { readFile, readdir, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const textExtensions = new Set([
  ".html",
  ".css",
  ".js",
  ".mjs",
  ".cjs",
  ".ts",
  ".tsx",
  ".json",
  ".md",
  ".txt",
  ".xml",
  ".yml",
  ".yaml",
  ".py",
  ".sh",
  ".env",
  ".example",
  ".toml",
  ".ini",
  ".conf",
]);
const skipDirectories = new Set([".git", "node_modules", "dist", "_site", ".next", "test-results"]);
const patterns = [
  ["AWS access key", /AKIA[0-9A-Z]{16}/],
  ["GitHub token", /gh[pousr]_[A-Za-z0-9]{36,}/],
  ["Google API key", /AIza[0-9A-Za-z_-]{35}/],
  ["OpenAI key", /sk-(?!ant-)[A-Za-z0-9]{20,}/],
  ["Anthropic key", /sk-ant-[A-Za-z0-9_-]{20,}/],
  ["Stripe live key", /sk_live_[0-9A-Za-z]{20,}/],
  ["Razorpay live key", /rzp_live_[0-9A-Za-z]{10,}/],
  ["Slack token", /xox[baprs]-[0-9A-Za-z-]{10,}/],
  ["Private key block", /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/],
  ["JWT-shaped token", /eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/],
];
const assignment =
  /^\s*(?:export\s+)?([A-Z0-9_]*(?:SECRET|TOKEN|PASSWORD|PASSWD|API_KEY|PRIVATE_KEY|ACCESS_KEY)[A-Z0-9_]*)\s*=\s*["']?([^"'\s#]+)/;
const placeholderWords = [
  "replace",
  "change-me",
  "changeme",
  "your-",
  "example",
  "placeholder",
  "dummy",
  "sample",
  "demo",
  "mock",
  "local",
  "test",
  "dev-",
  "none",
  "null",
  "false",
  "true",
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

function trackedFiles() {
  try {
    const output = execFileSync("git", ["ls-files", "-z"], {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
    return output
      .split("\0")
      .filter(Boolean)
      .map((file) => path.join(root, file));
  } catch {
    return [];
  }
}

const files = trackedFiles().length > 0 ? trackedFiles() : await walk(root);
const findings = [];
let scanned = 0;

for (const file of files) {
  const extension = path.extname(file).toLowerCase();
  const basename = path.basename(file);
  if (!textExtensions.has(extension) && !basename.startsWith(".env")) continue;
  const info = await stat(file).catch(() => null);
  if (!info?.isFile() || info.size > 2_000_000) continue;

  const text = await readFile(file, "utf8").catch(() => "");
  if (!text) continue;
  scanned += 1;

  const lines = text.split(/\r?\n/);
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    for (const [label, pattern] of patterns) {
      if (pattern.test(line)) {
        findings.push(`${path.relative(root, file)}:${index + 1} — ${label}`);
      }
    }

    const match = assignment.exec(line);
    if (!match) continue;
    const key = match[1];
    const value = match[2].trim();
    if (!value || value.startsWith("$") || value.startsWith("<") || value.startsWith("{{")) {
      continue;
    }
    const lower = value.toLowerCase();
    if (placeholderWords.some((word) => lower.includes(word))) continue;
    if (value.length < 8) continue;
    findings.push(
      `${path.relative(root, file)}:${index + 1} — non-placeholder assignment for ${key}`,
    );
  }
}

if (findings.length > 0) {
  console.error(`Potential secrets found (${findings.length}):\n`);
  for (const finding of findings) console.error(`  ${finding}`);
  console.error("\nRemove the value and rotate the credential. Do not print the value.");
  process.exit(1);
}

console.log(`Scanned ${scanned} tracked text files; no secret patterns found.`);
