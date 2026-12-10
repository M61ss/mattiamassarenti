// @ts-check
import { defineConfig, fontProviders } from "astro/config";
import sitemap from "@astrojs/sitemap";
import tailwindcss from "@tailwindcss/vite";
import { readFile, rm, writeFile } from "node:fs/promises";

/**
 * Moves the prerendered knowledge pack (src/pages/assistant/knowledge.json.ts)
 * next to the Netlify Function, which bundles it, and keeps it off the
 * published site. Netlify bundles functions after the build command, so the
 * file is always fresh.
 * @returns {import("astro").AstroIntegration}
 */
function assistantKnowledge() {
  return {
    name: "assistant-knowledge",
    hooks: {
      "astro:build:done": async ({ dir, logger }) => {
        const source = new URL("assistant/knowledge.json", dir);
        const target = new URL("./netlify/functions/assistant/knowledge.generated.json", import.meta.url);
        await writeFile(target, await readFile(source));
        await rm(new URL("assistant/", dir), { recursive: true, force: true });
        logger.info("knowledge pack written to netlify/functions/assistant/knowledge.generated.json");
      },
    },
  };
}

const SITE_URL = process.env.SITE_URL ?? "https://mattiamassarenti.com";

// https://astro.build/config
export default defineConfig({
  site: SITE_URL,
  trailingSlash: "ignore",
  i18n: {
    defaultLocale: "en",
    locales: ["en", "it"],
    routing: { prefixDefaultLocale: false },
  },
  integrations: [
    sitemap({
      i18n: { defaultLocale: "en", locales: { en: "en", it: "it" } },
      filter: (page) => !page.includes("/dev/") && !page.includes("/assistant/"),
    }),
    assistantKnowledge(),
  ],
  fonts: [
    {
      provider: fontProviders.fontsource(),
      name: "Rajdhani",
      cssVariable: "--font-display",
      weights: ["500", "600", "700"],
      styles: ["normal"],
      subsets: ["latin"],
      fallbacks: ["Arial Narrow", "sans-serif"],
    },
    {
      provider: fontProviders.fontsource(),
      name: "Exo 2",
      cssVariable: "--font-body",
      weights: ["300 700"],
      styles: ["normal"],
      subsets: ["latin"],
      fallbacks: ["sans-serif"],
    },
    {
      provider: fontProviders.fontsource(),
      name: "JetBrains Mono",
      cssVariable: "--font-mono",
      weights: ["400 600"],
      styles: ["normal"],
      subsets: ["latin"],
      fallbacks: ["monospace"],
    },
  ],
  vite: {
    plugins: [tailwindcss()],
  },
});
