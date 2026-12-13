/**
 * LeadFlow — zero-cost lead routing backend
 * Google Apps Script + Google Sheets + email (WhatsApp optional)
 *
 * Setup:
 * 1. Create a Google Sheet. Add a tab named "Leads" (or change SHEET_NAME below).
 * 2. Extensions → Apps Script. Replace the default file with this code.
 * 3. Set NOTIFY_EMAIL. Leave WhatsApp blank to run email-only.
 * 4. Deploy → New deployment → Web app.
 *    Execute as: Me. Who has access: Anyone.
 * 5. Copy the web app URL into your form handler.
 *
 * The script accepts JSON or form-encoded POSTs. It returns JSON, but a
 * cross-origin browser fetch may only see an opaque response; the Sheet row is
 * still written. See README.md for the client-side notes.
 */

const CONFIG = {
  SHEET_NAME: "Leads",
  NOTIFY_EMAIL: "hello@polarbeam.dev",

  // Optional WhatsApp Cloud API alert. Leave all three blank to skip.
  // Text alerts only work inside an open 24-hour conversation window.
  // For business-initiated messages, use an approved template instead.
  WHATSAPP_TO: "", // e.g. '919999999999'
  META_TOKEN: "", // Meta developer app access token
  META_PHONE_ID: "", // WhatsApp sender phone number ID
  META_VERSION: "v23.0", // update to the current Graph API version
};

const HEADERS = ["received_at", "name", "email", "company", "budget", "message", "owner", "status"];

function doGet() {
  return json({ ok: true, service: "leadflow", version: "1.0" });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  let locked = false;

  try {
    lock.waitLock(10000);
    locked = true;

    const payload = parsePayload(e);
    const lead = cleanLead(payload);

    if (!lead.name || !isEmail(lead.email)) {
      return json({ ok: false, error: "A name and a valid email are required." });
    }

    const route = routeFor(lead.budget);
    const sheet = getSheet();

    sheet.appendRow([
      new Date(),
      lead.name,
      lead.email,
      lead.company,
      lead.budget,
      lead.message,
      route.owner,
      "new",
    ]);

    MailApp.sendEmail({
      to: CONFIG.NOTIFY_EMAIL,
      replyTo: lead.email,
      subject: `[${route.owner}] New lead: ${lead.name} · ${lead.budget || "budget not set"}`,
      body: [
        "New enquiry from LeadFlow.",
        "",
        `Name: ${lead.name}`,
        `Email: ${lead.email}`,
        `Company: ${lead.company || "—"}`,
        `Budget: ${lead.budget || "—"}`,
        "",
        lead.message || "(no message)",
        "",
        `Route: ${route.owner} queue · ${route.sla} SLA`,
        `Sheet: ${SpreadsheetApp.getActiveSpreadsheet().getUrl()}`,
      ].join("\n"),
    });

    let whatsapp = "skipped";
    if (CONFIG.WHATSAPP_TO && CONFIG.META_TOKEN && CONFIG.META_PHONE_ID) {
      try {
        sendWhatsApp(
          `New ${route.owner} lead: ${lead.name} (${lead.budget || "budget not set"}). ` +
            `Check the sheet.`,
        );
        whatsapp = "sent";
      } catch (error) {
        whatsapp = "failed";
        console.error("WhatsApp alert failed", error);
      }
    }

    return json({ ok: true, owner: route.owner, whatsapp });
  } catch (error) {
    console.error(error);
    return json({ ok: false, error: String(error) });
  } finally {
    if (locked) lock.releaseLock();
  }
}

/* ---------- payload helpers ---------- */

function parsePayload(e) {
  if (e && e.postData && e.postData.contents) {
    try {
      return JSON.parse(e.postData.contents);
    } catch (error) {
      return e.parameter || {};
    }
  }
  return (e && e.parameter) || {};
}

function cleanLead(payload) {
  return {
    name: text(payload.name),
    email: text(payload.email),
    company: text(payload.company),
    budget: text(payload.budget),
    message: text(payload.message),
  };
}

function text(value) {
  return String(value || "")
    .trim()
    .slice(0, 2000);
}

function isEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function routeFor(budget) {
  if (budget.indexOf("3L+") !== -1) return { owner: "Founder", sla: "15 min" };
  if (budget.indexOf("1–3L") !== -1 || budget.indexOf("1-3L") !== -1) {
    return { owner: "Studio", sla: "1 hour" };
  }
  if (budget.indexOf("50k") !== -1) return { owner: "Sales", sla: "4 hours" };
  return { owner: "Nurture", sla: "48 hours" };
}

/* ---------- sheet ---------- */

function getSheet() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = book.getSheetByName(CONFIG.SHEET_NAME);

  if (!sheet) sheet = book.insertSheet(CONFIG.SHEET_NAME);

  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight("bold");
    sheet.setFrozenRows(1);
  }

  return sheet;
}

/* ---------- optional WhatsApp Cloud API ---------- */

function sendWhatsApp(message) {
  const url =
    "https://graph.facebook.com/" + CONFIG.META_VERSION + "/" + CONFIG.META_PHONE_ID + "/messages";

  const response = UrlFetchApp.fetch(url, {
    method: "post",
    contentType: "application/json",
    headers: { Authorization: "Bearer " + CONFIG.META_TOKEN },
    muteHttpExceptions: true,
    payload: JSON.stringify({
      messaging_product: "whatsapp",
      to: CONFIG.WHATSAPP_TO,
      type: "text",
      text: { body: message },
    }),
  });

  if (response.getResponseCode() >= 300) {
    throw new Error("WhatsApp API error: " + response.getContentText());
  }
}

/* ---------- response ---------- */

function json(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(
    ContentService.MimeType.JSON,
  );
}
