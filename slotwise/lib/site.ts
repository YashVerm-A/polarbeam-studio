/**
 * Server-side deployment mode and sales identity.
 *
 * SITE_MODE=demo    → SlotWise marketing site + demo tenants (default)
 * SITE_MODE=client  → single-tenant deployment; `/` redirects to `/b/<slug>`
 */

export type SiteMode = "demo" | "client";

export function siteMode(): SiteMode {
  return process.env.SITE_MODE?.trim().toLowerCase() === "client" ? "client" : "demo";
}

export function isClientMode() {
  return siteMode() === "client";
}

export function isDemoMode() {
  return siteMode() === "demo";
}

/** Lowercased booking slug for a single-tenant deployment. Empty when unset. */
export function singleTenantSlug() {
  return (process.env.SINGLE_TENANT_SLUG ?? "").trim().toLowerCase();
}

export function siteName() {
  return process.env.SITE_NAME?.trim() || "SlotWise";
}

export function appUrl() {
  const raw = process.env.APP_URL?.trim() || process.env.NEXTAUTH_URL?.trim() || "http://localhost:3100";
  return raw.replace(/\/+$/, "");
}

export function salesPhone() {
  const digits = (process.env.SALES_PHONE ?? "").replace(/\D/g, "");
  return digits || "918127679906";
}

export function phoneDisplay(phone: string) {
  const digits = phone.replace(/\D/g, "");
  return digits.startsWith("91") && digits.length === 12
    ? `+91 ${digits.slice(2, 7)} ${digits.slice(7)}`
    : `+${digits}`;
}

export function phoneLink(phone: string) {
  return `tel:+${phone.replace(/\D/g, "")}`;
}

export function salesEmail() {
  return process.env.SALES_EMAIL?.trim() || "hello@polarbeam.dev";
}

export function publicBookingPath() {
  if (isClientMode()) {
    const slug = singleTenantSlug();
    return slug ? `/b/${slug}` : "/login";
  }
  return "/b/demo-salon";
}
