// Take full-page screenshots of the running site at desktop and mobile widths.
// Usage: node scripts/screenshot.mjs <baseUrl> <outDir> <path> [path...]
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";

const [baseUrl, outDir, ...paths] = process.argv.slice(2);
if (!baseUrl || !outDir || paths.length === 0) {
  console.error("Usage: node scripts/screenshot.mjs <baseUrl> <outDir> <path> [path...]");
  process.exit(1);
}

const viewports = [
  { name: "desktop", width: 1440, height: 900, isMobile: false },
  { name: "mobile", width: 390, height: 844, isMobile: true },
];
const fullPage = process.env.FULL_PAGE !== "0";
const waitMs = Number(process.env.WAIT_MS ?? 3500);

mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? "chrome" });
for (const viewport of viewports) {
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    isMobile: viewport.isMobile,
    hasTouch: viewport.isMobile,
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  page.on("pageerror", (error) => console.error(`[${viewport.name}] page error:`, error.message));
  page.on("console", (msg) => msg.type() === "error" && console.error(`[${viewport.name}] console:`, msg.text()));
  for (const path of paths) {
    await page.goto(new URL(path, baseUrl).href, { waitUntil: "networkidle" });
    await page.waitForTimeout(waitMs);
    const slug = path.replace(/^\/|\/$/g, "").replace(/\//g, "_") || "home";
    const file = join(outDir, `${slug}-${viewport.name}.png`);
    await page.screenshot({ path: file, fullPage });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    console.log(`${file}${overflow > 0 ? `  (horizontal overflow ${overflow}px)` : ""}`);
  }
  await context.close();
}
await browser.close();
