// Render the Open Graph images and the PNG/ICO icons from the running site.
// Usage: npm run build && npx astro preview --port 4330, then
//        node scripts/generate-assets.mjs http://localhost:4330
// Writes public/og/{en,it}.png, public/apple-touch-icon.png, public/icon-192.png,
// public/icon-512.png and public/favicon.ico. The outputs are committed.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const baseUrl = process.argv[2];
if (!baseUrl) {
  console.error("Usage: node scripts/generate-assets.mjs <baseUrl>");
  process.exit(1);
}

const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? "chrome" });
mkdirSync("public/og", { recursive: true });

// Open Graph cards.
const og = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
for (const locale of ["en", "it"]) {
  await og.goto(`${baseUrl}/dev/og/${locale}`, { waitUntil: "networkidle" });
  await og.evaluate(() => document.fonts.ready);
  await og.locator("[data-og]").screenshot({ path: `public/og/${locale}.png`, animations: "disabled" });
  console.log(`public/og/${locale}.png`);
}

// Icons from the SVG favicon. Home-screen icons get extra padding so the mark
// survives rounded or circular masks.
const svg = readFileSync("public/favicon.svg", "utf8");
const icon = await browser.newPage({ deviceScaleFactor: 1 });
async function render(size, padding) {
  await icon.setViewportSize({ width: size, height: size });
  const inner = size - padding * 2;
  await icon.setContent(
    `<body style="margin:0;background:#02070d;display:grid;place-items:center;width:${size}px;height:${size}px">` +
      `<div style="width:${inner}px;height:${inner}px">${svg.replace("<svg ", '<svg width="100%" height="100%" ')}</div></body>`,
  );
  return icon.screenshot({ type: "png", omitBackground: false });
}
const outputs = { "apple-touch-icon.png": [180, 18], "icon-192.png": [192, 20], "icon-512.png": [512, 64] };
for (const [file, [size, padding]] of Object.entries(outputs)) {
  writeFileSync(`public/${file}`, await render(size, padding));
  console.log(`public/${file}`);
}

// favicon.ico holding one 32×32 PNG (supported by every current browser).
const png = await render(32, 0);
const header = Buffer.alloc(22);
header.writeUInt16LE(0, 0); // reserved
header.writeUInt16LE(1, 2); // type: icon
header.writeUInt16LE(1, 4); // one image
header.writeUInt8(32, 6); // width
header.writeUInt8(32, 7); // height
header.writeUInt8(0, 8); // no palette
header.writeUInt8(0, 9); // reserved
header.writeUInt16LE(1, 10); // colour planes
header.writeUInt16LE(32, 12); // bits per pixel
header.writeUInt32LE(png.length, 14); // image size
header.writeUInt32LE(22, 18); // image offset
writeFileSync("public/favicon.ico", Buffer.concat([header, png]));
console.log("public/favicon.ico");

await browser.close();
