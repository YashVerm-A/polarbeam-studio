import { defineConfig } from "vite";
import { replaceTokens } from "./scripts/tokens.mjs";

// This is a multi-page static site. Vite is only the local development server;
// the production build is a deterministic copy in scripts/build.mjs.
export default defineConfig({
  appType: "mpa",
  publicDir: "public",
  server: {
    port: 4173,
    strictPort: true,
  },
  plugins: [
    {
      name: "site-config-tokens",
      transformIndexHtml(html) {
        return replaceTokens(html);
      },
      transform(code, id) {
        if (id.includes("/slotwise/") || id.includes("/projects/cutout/vendor/")) return null;
        if (/\.(?:html|css|js|mjs|txt|xml|webmanifest)(?:\?.*)?$/.test(id)) {
          return { code: replaceTokens(code), map: null };
        }
        return null;
      },
    },
  ],
});
