// Checks of the built docs site: every page has its Content Security Policy, nothing inline, and the
// files it names exist. Run with `npm run build && npm run check`.

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";

const site = new URL("../../dist/", import.meta.url).pathname;
const errors = [];
const pages = readdirSync(join(site, "docs"), { recursive: true }).filter((n) =>
  n.endsWith(".html"),
);
if (!pages.includes("social-web.html")) errors.push("dist/docs/social-web.html is missing");

for (const name of pages) {
  const html = readFileSync(join(site, "docs", name), "utf8");
  if (!/http-equiv="Content-Security-Policy"/.test(html)) {
    errors.push(`docs/${name} has no Content Security Policy`);
  }
  // Text in code blocks is escaped, so only real tags match.
  if (/<script(?![^>]*\ssrc=)[^>]*>|<style[\s>]|<[a-z][^>]*\s(style|on[a-z]+)="/i.test(html)) {
    errors.push(`docs/${name} has inline code or styles`);
  }
  if (name === "social-web.html" && !/property="og:image"/.test(html)) {
    errors.push(`docs/${name} has no og:image`);
  }
  for (const [, url] of html.matchAll(/<[a-z][^>]*\s(?:href|src)="([^"]+)"/g)) {
    const [file] = url.split(/[?#]/);
    if (
      file &&
      !/^([a-z][a-z0-9+.-]*:|\/\/)/i.test(file) &&
      !existsSync(join(site, "docs", dirname(name), file))
    ) {
      errors.push(`docs/${name} names a missing file: ${file}`);
    }
  }
}

for (const message of errors) console.error(`error: ${message}`);
if (errors.length) process.exit(1);
console.log(`check: ok (${pages.length} docs pages)`);
