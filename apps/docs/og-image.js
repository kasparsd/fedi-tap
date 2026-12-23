// Renders docs/images/social-web-og.png, 1200×630, the Social Web page's link preview, from the
// picture of the illustration in the docs. Run with `node apps/docs/og-image.js`.
// Set CHROMIUM_PATH to use a browser other than the one `npm run e2e:install` installs.
import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const images = new URL("../../docs/images/", import.meta.url).pathname;
const picture = readFileSync(`${images}social-web.png`).toString("base64");

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(`<!doctype html>
<style>
  body { margin: 0; width: 1200px; height: 630px; display: flex; align-items: center; overflow: hidden;
    background: #fff; color: #111; font-family: Inter, system-ui, sans-serif; }
  div { width: 500px; padding-left: 64px; box-sizing: border-box; }
  h1 { font-size: 76px; line-height: 1.05; margin: 0 0 24px; }
  p { font-size: 32px; line-height: 1.35; margin: 0; color: #444; }
  img { width: 660px; margin-left: 20px; }
</style>
<div><h1>Social Web</h1><p>One address, linked to every form of a post or profile.</p></div>
<img src="data:image/png;base64,${picture}" alt="">`);
await page.screenshot({ path: `${images}social-web-og.png` });
await browser.close();
