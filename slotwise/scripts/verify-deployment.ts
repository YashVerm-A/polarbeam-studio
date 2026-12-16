/**
 * Post-deploy smoke checks for a SlotWise deployment.
 *
 *   pnpm verify:deployment -- --url https://slotwise.polarbeam.dev --mode demo
 *   pnpm verify:deployment -- --url https://book.example.com --mode client --slug my-business
 *
 * Optional:
 *   --cron  also call /api/cron/maintenance with CRON_SECRET (expires stale holds)
 *
 * Exits non-zero if any check fails. Never prints secrets.
 */
try {
  process.loadEnvFile(".env");
} catch {
  // Env may already be present in the shell or CI.
}

type Mode = "demo" | "client";

function arg(name: string) {
  const index = process.argv.indexOf(`--${name}`);
  if (index === -1) return undefined;
  return process.argv[index + 1];
}

function normalizeMode(value: string | undefined): Mode {
  return value?.trim().toLowerCase() === "client" ? "client" : "demo";
}

const baseUrl = (arg("url") ?? process.env.VERIFY_URL ?? process.env.APP_URL ?? process.env.NEXTAUTH_URL ?? "http://localhost:3100")
  .trim()
  .replace(/\/+$/, "");
const mode = normalizeMode(arg("mode") ?? process.env.SITE_MODE);
const slug = (arg("slug") ?? process.env.SINGLE_TENANT_SLUG ?? (mode === "demo" ? "demo-salon" : "")).trim().toLowerCase();
const runCron = process.argv.includes("--cron");
const timeoutMs = 30_000;

const results: { name: string; ok: boolean; detail?: string }[] = [];

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

async function request(path: string, init: RequestInit = {}) {
  return fetch(`${baseUrl}${path}`, {
    ...init,
    redirect: init.redirect ?? "follow",
    headers: { "user-agent": "slotwise-verify/1.0", ...(init.headers ?? {}) },
    signal: AbortSignal.timeout(timeoutMs),
  });
}

async function check(name: string, run: () => Promise<string | void>) {
  try {
    const detail = await run();
    results.push({ name, ok: true, detail: detail ?? undefined });
    console.log(`PASS  ${name}${detail ? ` — ${detail}` : ""}`);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    results.push({ name, ok: false, detail });
    console.log(`FAIL  ${name} — ${detail}`);
  }
}

function hasHeader(headers: Headers, name: string, expected: string) {
  const value = headers.get(name);
  assert(value, `missing ${name}`);
  assert(value.toLowerCase().includes(expected.toLowerCase()), `${name} was "${value}"`);
}

async function main() {
  if (mode === "client") {
    assert(slug, "Client mode requires --slug or SINGLE_TENANT_SLUG");
  }

  console.log(`Verifying ${baseUrl} (mode=${mode}${slug ? `, slug=${slug}` : ""})\n`);

  await check("GET /api/health returns 200 with ok=true", async () => {
    const response = await request("/api/health");
    assert(response.status === 200, `status ${response.status}`);
    const body = (await response.json()) as { ok?: boolean; service?: string };
    assert(body.ok === true && body.service === "slotwise", "unexpected response body");
    assert((response.headers.get("cache-control") ?? "").includes("no-store"), "cache-control is not no-store");
    return "database reachable";
  });

  await check("GET /api/ping returns 200 without auth", async () => {
    const response = await request("/api/ping");
    assert(response.status === 200, `status ${response.status}`);
    const body = (await response.json()) as { ok?: boolean };
    assert(body.ok === true, "unexpected response body");
    return "liveness ok";
  });

  await check("GET /api/cron/maintenance rejects missing auth with 401", async () => {
    const response = await request("/api/cron/maintenance");
    assert(response.status === 401, `status ${response.status}`);
  });

  if (runCron) {
    await check("GET /api/cron/maintenance accepts CRON_SECRET", async () => {
      const secret = process.env.CRON_SECRET?.trim();
      assert(secret, "CRON_SECRET is not set");
      const response = await request("/api/cron/maintenance", {
        headers: { authorization: `Bearer ${secret}` },
      });
      assert(response.status === 200, `status ${response.status}`);
      const body = (await response.json()) as { ok?: boolean; skipped?: boolean };
      assert(body.ok === true, "unexpected response body");
      return body.skipped ? "lock held; skipped" : "cron ran";
    });
  }

  await check(
    mode === "client" ? "GET / redirects to the client booking page" : "GET / serves the sales page",
    async () => {
      if (mode === "client") {
        const response = await request("/", { redirect: "manual" });
        assert(
          [301, 302, 303, 307, 308].includes(response.status),
          `expected redirect, got ${response.status}`,
        );
        const location = response.headers.get("location") ?? "";
        assert(location.includes(`/b/${slug}`), `unexpected location "${location}"`);
        return `→ ${location}`;
      }
      const response = await request("/");
      assert(response.status === 200, `status ${response.status}`);
      const html = await response.text();
      assert(html.includes("Start setup"), "sales page is missing the Start setup CTA");
      return "200";
    },
  );

  await check(`GET /b/${slug} serves the booking page`, async () => {
    const response = await request(`/b/${slug}`);
    assert(response.status === 200, `status ${response.status}`);
    return "200";
  });

  await check("GET /login serves sign-in and hides demo credentials in client mode", async () => {
    const response = await request("/login");
    assert(response.status === 200, `status ${response.status}`);
    const html = await response.text();
    assert(html.includes("Sign in"), "login page did not render");
    if (mode === "client") {
      for (const needle of ["demo1234", "owner@demo", "Salon demo", "Clinic demo"]) {
        assert(!html.includes(needle), `login page leaks demo text "${needle}"`);
      }
    }
    return mode === "client" ? "no demo hints" : "demo hints present as expected";
  });

  await check("Security headers are present", async () => {
    const response = await request(`/b/${slug}`);
    hasHeader(response.headers, "strict-transport-security", "max-age=63072000");
    hasHeader(response.headers, "x-content-type-options", "nosniff");
    hasHeader(response.headers, "x-frame-options", "deny");
    hasHeader(response.headers, "referrer-policy", "strict-origin-when-cross-origin");
    hasHeader(response.headers, "permissions-policy", "camera=()");
    assert(!response.headers.get("x-powered-by"), "x-powered-by header is exposed");
    return "5 headers present, x-powered-by hidden";
  });

  await check("GET /robots.txt matches deployment mode", async () => {
    const response = await request("/robots.txt");
    assert(response.status === 200, `status ${response.status}`);
    const body = await response.text();
    assert(body.includes("Disallow: /dashboard"), "missing /dashboard disallow");
    assert(body.includes("Disallow: /api"), "missing /api disallow");
    if (mode === "client") {
      assert(body.includes(`Allow: /b/${slug}`), `missing allow for /b/${slug}`);
      assert(!body.includes("/start"), "client robots.txt references /start");
    } else {
      assert(body.includes("Allow: /start"), "missing allow for /start");
      assert(body.includes("Sitemap:"), "missing sitemap reference");
    }
    return "ok";
  });

  await check("GET /sitemap.xml matches deployment mode", async () => {
    const response = await request("/sitemap.xml");
    assert(response.status === 200, `status ${response.status}`);
    const body = await response.text();
    if (mode === "client") {
      assert(body.includes(`/b/${slug}`), `sitemap is missing /b/${slug}`);
      assert(!body.includes("/start"), "client sitemap lists /start");
    } else {
      assert(body.includes("/start"), "sitemap is missing /start");
      assert(body.includes("/privacy"), "sitemap is missing /privacy");
    }
    return "ok";
  });

  if (mode === "demo") {
    for (const path of ["/start", "/privacy", "/terms", "/refund-policy"]) {
      await check(`GET ${path} returns 200`, async () => {
        const response = await request(path, { redirect: "manual" });
        assert(response.status === 200, `status ${response.status}`);
        return "200";
      });
    }
  } else {
    await check("GET /start is not exposed in client mode", async () => {
      const response = await request("/start", { redirect: "manual" });
      assert(response.status === 404, `status ${response.status}`);
    });
  }

  const failed = results.filter((result) => !result.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  if (failed.length > 0) {
    console.error(`\nFailed: ${failed.map((result) => result.name).join("; ")}`);
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
