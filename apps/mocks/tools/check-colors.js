// Fails when a colour literal (hex, rgb(), hsl(), oklch()) appears in kit/ or screens/ outside the token file. Colours
// are Apple's semantic system colours, defined once in src/kit/tokens.css; components use `var(--label)`, `var(--tint)` …
// Not checked: shadow declarations (black at some opacity is not a UI colour), a line marked `color-ok`, and files that draw
// something that isn't FediTap's own UI: other apps and web pages (content), the system keyboard, the share sheet's app
// icons and the Photos library (device chrome and content).
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

const root = new URL("../src/", import.meta.url).pathname;
const SKIP = new Set([
  "kit/tokens.css",
  "kit/Thumb.svelte", // fixture photos
  "kit/Keyboard.svelte", // the system keyboard
  "kit/SystemShareSheet.svelte", // other apps' icons in the share sheet
  "kit/Window.svelte", // Mac window chrome
  "kit/AppIcon.svelte", // FediTap's app icon artwork
  "kit/AuthSession.svelte", // the server's own consent page
  "screens/WebPage.svelte", // the shared web page
  "screens/SafariHost.svelte", // Safari
  "screens/SafariMac.svelte", // Safari
  "screens/HomeHost.svelte", // the Home Screen
  "screens/SystemHost.svelte", // Control Center, Settings, other system screens
  "screens/PhotosHost.svelte", // Photos
]);
const LITERAL = /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab|lab|lch)\(/;

/** @param {string} dir @returns {string[]} */
function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
}

let bad = 0;
for (const sub of ["kit", "screens"]) {
  for (const file of walk(join(root, sub))) {
    const rel = relative(root, file);
    if (SKIP.has(rel) || !/\.(svelte|css|js)$/.test(file)) continue;
    readFileSync(file, "utf8")
      .split("\n")
      .forEach((line, i) => {
        if (/shadow|color-ok/.test(line) || !LITERAL.test(line.replace(/var\([^)]*\)/g, ""))) return;
        console.error(`${rel}:${i + 1}: colour literal, use a token from kit/tokens.css: ${line.trim().slice(0, 100)}`);
        bad++;
      });
  }
}
if (bad) {
  console.error(`${bad} colour literal(s) outside the token file.`);
  process.exit(1);
}
console.log("Colours: no literals outside tokens.css.");
