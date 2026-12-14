const ALLOWED_ORIGINS = new Set([
  "https://polarbeam.dev",
  "https://www.polarbeam.dev",
  "https://polarbeam-studio.pages.dev",
]);

const MAX_BODY_BYTES = 12_000;
const RATE_LIMIT = 4;
const RATE_WINDOW_SECONDS = 600;
const MAX_MESSAGE = 5_000;

const SINGLE_LINE = /[\r\n\t]+/g;
// Strip control characters before they reach an email header or HTML body.
// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

function text(value, max) {
  return String(value ?? "")
    .replace(CONTROL_CHARS, "")
    .replace(SINGLE_LINE, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function multiline(value, max) {
  return String(value ?? "")
    .replace(CONTROL_CHARS, "")
    .replace(/\r\n?/g, "\n")
    .trim()
    .slice(0, max);
}

function isEmail(value) {
  return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function escapeHtml(value) {
  return value.replace(
    /[&<>"']/g,
    (character) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character],
  );
}

function row(label, value) {
  if (!value) return "";
  return `<tr><th align="left" style="padding:4px 12px 4px 0;vertical-align:top">${label}</th><td style="padding:4px 0">${escapeHtml(value)}</td></tr>`;
}

async function rateLimited(request) {
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const key = new Request(`https://rate-limit.polarbeam.dev/contact/${encodeURIComponent(ip)}`);
  const cache = caches.default;

  let hits = 0;
  try {
    const cached = await cache.match(key);
    if (cached) hits = Number(await cached.text()) || 0;
  } catch {
    return false;
  }

  if (hits >= RATE_LIMIT) return true;

  try {
    await cache.put(
      key,
      new Response(String(hits + 1), {
        headers: { "cache-control": `max-age=${RATE_WINDOW_SECONDS}` },
      }),
    );
  } catch {
    return false;
  }

  return false;
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const origin = request.headers.get("Origin");
  if (!origin || !ALLOWED_ORIGINS.has(origin)) {
    return json({ ok: false, error: "forbidden" }, 403);
  }

  const contentType = request.headers.get("Content-Type") || "";
  if (!contentType.toLowerCase().startsWith("application/json")) {
    return json({ ok: false, error: "unsupported_media_type" }, 415);
  }

  const declaredLength = Number(request.headers.get("Content-Length") || "0");
  if (declaredLength > MAX_BODY_BYTES) {
    return json({ ok: false, error: "payload_too_large" }, 413);
  }

  let payload;
  try {
    const raw = await request.text();
    if (raw.length > MAX_BODY_BYTES) {
      return json({ ok: false, error: "payload_too_large" }, 413);
    }
    payload = JSON.parse(raw);
  } catch {
    return json({ ok: false, error: "invalid_json" }, 400);
  }

  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return json({ ok: false, error: "invalid_json" }, 400);
  }

  // Honeypot: real visitors never see or fill this field.
  if (text(payload.company_website, 200)) {
    return json({ ok: true }, 200);
  }

  if (await rateLimited(request)) {
    return new Response(JSON.stringify({ ok: false, error: "rate_limited" }), {
      status: 429,
      headers: {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "no-store",
        "retry-after": String(RATE_WINDOW_SECONDS),
      },
    });
  }

  const name = text(payload.name, 100);
  const business = text(payload.business, 120);
  const email = text(payload.email, 254);
  const phone = text(payload.phone, 40);
  const project = text(payload.project, 80);
  const budget = text(payload.budget, 40);
  const message = multiline(payload.message, MAX_MESSAGE);

  if (!name || !isEmail(email) || message.length < 10) {
    return json({ ok: false, error: "invalid_fields" }, 422);
  }

  const apiKey = env.BREVO_FORM_API_KEY || env.BREVO_API_KEY;
  if (!apiKey) {
    console.error("contact: Brevo API key is not configured");
    return json({ ok: false, error: "unavailable" }, 500);
  }

  const subject = `Project enquiry — ${name}${business ? ` (${business})` : ""}`;
  const plain = [
    "New project enquiry from polarbeam.dev",
    "",
    `Name: ${name}`,
    `Business: ${business || "Not specified"}`,
    `Email: ${email}`,
    `Phone / WhatsApp: ${phone || "Not specified"}`,
    `Project: ${project || "Not specified"}`,
    `Budget: ${budget || "Not specified"}`,
    "",
    "What is manual or slow today:",
    message,
  ].join("\n");

  const html = [
    '<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.55;color:#111">',
    '<h2 style="margin:0 0 12px;font-size:18px">New project enquiry</h2>',
    '<table cellpadding="0" cellspacing="0" style="border-collapse:collapse">',
    row("Name", name),
    row("Business", business),
    row("Email", email),
    row("Phone / WhatsApp", phone),
    row("Project", project),
    row("Budget", budget),
    "</table>",
    '<p style="margin:16px 0 4px"><strong>What is manual or slow today:</strong></p>',
    `<p style="margin:0;white-space:pre-wrap">${escapeHtml(message)}</p>`,
    '<p style="margin:18px 0 0;color:#666;font-size:12px">Sent from the polarbeam.dev contact form.</p>',
    "</div>",
  ].join("");

  let response;
  try {
    response = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": apiKey,
        accept: "application/json",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        sender: { name: "Polarbeam Studio", email: "hello@polarbeam.dev" },
        to: [{ email: env.CONTACT_TO_EMAIL || "hello@polarbeam.dev", name: "Polarbeam Studio" }],
        replyTo: { email, name },
        subject,
        textContent: plain,
        htmlContent: html,
        tags: ["contact-form"],
      }),
      signal: AbortSignal.timeout(10_000),
    });
  } catch (error) {
    console.error("contact: Brevo request failed", error?.name || "unknown");
    return json({ ok: false, error: "send_failed" }, 502);
  }

  if (!response.ok) {
    console.error("contact: Brevo returned", response.status);
    return json({ ok: false, error: "send_failed" }, 502);
  }

  return json({ ok: true }, 200);
}
