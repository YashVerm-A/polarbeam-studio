import config from "../site.config.mjs";

// Keep new placeholders in this map. The build refuses to write a file that
// still contains an unresolved {{TOKEN}}.
export const tokenMap = Object.freeze({
  "{{STUDIO_NAME}}": config.studioName,
  "{{STUDIO_SHORT}}": config.studioShort,
  "{{DOMAIN}}": config.domain,
  "{{SITE_URL}}": config.siteUrl,
  "{{EMAIL}}": config.email,
  "{{WHATSAPP_DISPLAY}}": config.whatsappDisplay,
  "{{WHATSAPP_DIGITS}}": config.whatsappDigits,
  "{{FOUNDER}}": config.founder,
  "{{LOCATION}}": config.location,
  "{{REPO_URL}}": config.repoUrl,
  "{{TAGLINE}}": config.tagline,
});

export function replaceTokens(text) {
  let output = text;
  for (const [token, value] of Object.entries(tokenMap)) {
    output = output.split(token).join(value);
  }
  return output;
}

export function findTokens(text) {
  return [...new Set(text.match(/\{\{[A-Z0-9_]+\}\}/g) || [])];
}
