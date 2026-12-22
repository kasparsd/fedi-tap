// Renders tools/icons/icon.svg to the web app's PNG icons with Playwright's Chromium:
// public/icon-192.png, public/icon-512.png and public/apple-touch-icon.png (180).
// Run with `npm run icons:web`; set CHROMIUM_PATH to use another Chromium.
import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const root = new URL("../..", import.meta.url).pathname;
const source = readFileSync(`${root}tools/icons/icon.svg`, "utf8");
const sizes = { "icon-192.png": 192, "icon-512.png": 512, "apple-touch-icon.png": 180 };

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const page = await browser.newPage();
for (const [name, size] of Object.entries(sizes)) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<body style="margin:0">${source.replace("<svg ", `<svg width="${size}" height="${size}" `)}</body>`,
  );
  await page.screenshot({ path: `${root}public/${name}` });
}
await browser.close();
