// Screenshots of every flow step (and a consistency check) with Playwright + Chromium.
//   npm run screenshots                      all flows, iPhone, light
//   npm run screenshots -- --devices iphone,ipad,mac --themes light --flows F2,F4
//   npm run screenshots -- --check           only load every step and report errors (no images)
// Output: docs/native/mocks/<flow>/<NN>-<step>-<device>[-dark].png (cropped to the device frame; light only, dark mode is in the live gallery).
import { spawnSync } from "node:child_process";
import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { preview } from "vite";
import { FLOWS, stepsFor } from "../src/flows/index.js";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const out = join(root, "..", "..", "docs", "native", "mocks");

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};
const check = args.includes("--check");
const devices = opt("devices", "iphone").split(",");
const themes = opt("themes", "light").split(",");
const only = opt("flows", "")?.split(",").filter(Boolean);
const dtAlias = { xxxlarge: "xxxl", ax3: "ax3", default: "default", xxxl: "xxxl" };
const dt = dtAlias[String(opt("dt", "default")).toLowerCase()] ?? (console.error("--dt takes default, xxxl (or xxxLarge) or ax3"), process.exit(2));
const tag = dt === "default" ? "" : `-${dt}`;

const server = await preview({ root, preview: { port: 5199, strictPort: false, open: false }, logLevel: "error" });
const base = server.resolvedUrls?.local[0] ?? "http://localhost:5199/";
/** Playwright's own browser if installed, else any Chromium under PLAYWRIGHT_BROWSERS_PATH (or CHROMIUM_PATH). */
async function launch() {
  try {
    return await chromium.launch();
  } catch (e) {
    const { readdirSync, existsSync } = await import("node:fs");
    const dir = process.env.PLAYWRIGHT_BROWSERS_PATH ?? "/opt/pw-browsers";
    const candidates = [process.env.CHROMIUM_PATH];
    if (existsSync(dir)) {
      for (const d of readdirSync(dir).filter((x) => x.startsWith("chromium")).sort().reverse()) {
        candidates.push(join(dir, d, "chrome-headless-shell-linux64", "chrome-headless-shell"), join(dir, d, "chrome-linux64", "chrome"));
      }
    }
    for (const executablePath of candidates.filter((c) => c && existsSync(c))) {
      try {
        return await chromium.launch({ executablePath });
      } catch {}
    }
    throw e;
  }
}
const browser = await launch();
const ctx = await browser.newContext({ viewport: { width: 1500, height: 1000 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
/** @type {string[]} */
let problems = [];
page.on("pageerror", (e) => problems.push(`pageerror: ${e.message}`));
page.on("console", (m) => {
  if (m.type() === "error" && !/Failed to load resource/.test(m.text())) problems.push(`console: ${m.text()}`);
});

let count = 0;
const report = [];
/** Paths of every PNG written in this run; the rest in docs/native/mocks that this run covers is stale and removed. */
const written = new Set();
for (const flow of FLOWS) {
  if (only.length && !only.includes(flow.id)) continue;
  for (const device of devices) {
    if (!flow.devices.includes(device)) continue;
    const steps = stepsFor(flow, device);
    for (let i = 0; i < steps.length; i++) {
      for (const theme of themes) {
        problems = [];
        const url = `${base}#/flow/${flow.id}/step/${i + 1}?device=${device}&theme=${theme}&bare=1&instant=1${dt === "default" ? "" : `&dt=${dt}`}`;
        await page.goto("about:blank");
        await page.goto(url);
        await page.waitForSelector("[data-screen]");
        await page.waitForTimeout(120);
        const premature = await page.evaluate(() => {
          const m = /** @type {any} */ (window).__mock;
          return m?.cur.advanceWhen ? m.cur.advanceWhen(m.w) : false;
        });
        if (premature) problems.push("advanceWhen is already true on entry");
        // Content wider than its box: an in-flow child that sticks out of a container that doesn't scroll.
        const over = await page.evaluate(() => {
          const out = [];
          for (const el of document.querySelectorAll("[data-screen] *")) {
            if (el instanceof SVGElement || el.closest("[aria-hidden=true], svg")) continue;
            const cs = getComputedStyle(el);
            if (cs.overflowX === "auto" || cs.overflowX === "scroll" || cs.display === "inline" || cs.textOverflow === "ellipsis") continue;
            const r = el.getBoundingClientRect();
            if (r.width < 4) continue;
            for (const c of el.children) {
              const k = getComputedStyle(c);
              if (k.position === "absolute" || k.position === "fixed" || c instanceof SVGElement) continue;
              const cr = c.getBoundingClientRect();
              if (cr.width > 0 && (cr.right > r.right + 2 || cr.left < r.left - 2)) {
                out.push(`${el.tagName.toLowerCase()}.${String(el.className).split(" ")[0]} > ${c.tagName.toLowerCase()}.${String(c.className).split(" ")[0]} (${Math.round(cr.right - r.right)}px)`);
                break;
              }
            }
          }
          return out.slice(0, 3);
        });
        if (over.length) problems.push(`overflow: ${over.join(", ")}`);
        const name = `${String(i + 1).padStart(2, "0")}-${steps[i].id}-${device}${theme === "dark" ? "-dark" : ""}${tag}.png`;
        if (!check) {
          const dir = join(out, flow.id);
          mkdirSync(dir, { recursive: true });
          await page.locator("[data-device]").first().screenshot({ path: join(dir, name) });
          written.add(join(dir, name));
        }
        if (problems.length) report.push(`${flow.id}/${name}: ${problems.join("; ")}`);
        count++;
      }
    }
  }
}
await browser.close();
server.httpServer.close();

if (!check) {
  // Stale images: PNGs left from renamed or removed steps (or devices) of the flows, devices, themes and Dynamic Type size
  // this run covered. Narrowing the run (--flows, --devices) never deletes what it did not cover.
  const { existsSync } = await import("node:fs");
  const known = new Set(FLOWS.map((f) => f.id));
  const wanted = (only.length ? only : [...known]).filter((id) => existsSync(join(out, id)));
  const stale = [];
  for (const entry of readdirSync(out, { withFileTypes: true })) {
    if (entry.isDirectory() && !only.length && !known.has(entry.name)) stale.push(join(out, entry.name));
  }
  for (const id of wanted) {
    if (!known.has(id)) continue;
    for (const f of readdirSync(join(out, id)).filter((x) => x.endsWith(".png"))) {
      const m = /^\d+-.+-(iphone|ipad|mac)(-dark)?(-(?:xxxl|ax3))?\.png$/.exec(f);
      if (!m) continue;
      const covered = devices.includes(m[1]) && themes.includes(m[2] ? "dark" : "light") && (m[3] ?? "") === tag;
      if (covered && !written.has(join(out, id, f))) stale.push(join(out, id, f));
    }
  }
  for (const p of stale) rmSync(p, { recursive: true, force: true });
  if (stale.length) console.log(`Removed ${stale.length} stale image${stale.length === 1 ? "" : "s"}.`);
}

if (!check) {
  // The index of images: one table per flow, one row per step, one column per device.
  const { readdirSync, existsSync } = await import("node:fs");
  const names = { iphone: "iPhone", ipad: "iPad", mac: "Mac" };
  // Image widths in the table, in px: the three columns together fit the page.
  const widths = { iphone: 120, ipad: 210, mac: 270 };
  const lines = [
    "# Native mocks: screenshots",
    "",
    "Generated by `npm run screenshots` in [`apps/mocks`](../../apps/mocks/README.md). One row per flow step, one",
    "column per device (the Mac at 1×, 1280×800 pt); click an image for the full-size PNG. Light mode only; dark mode (and Dynamic Type) is in the live gallery.",
    "The interactive mocks are the source of truth; these are for review and for linking from issues.",
    "",
  ];
  for (const flow of FLOWS) {
    const dir = join(out, flow.id);
    if (!existsSync(dir)) continue;
    const files = readdirSync(dir).filter((f) => f.endsWith(".png"));
    const cols = ["iphone", "ipad", "mac"].filter((d) => flow.devices.includes(d));
    lines.push(`## ${flow.id} ${flow.title}`, "", flow.summary, "");
    lines.push(`| Step | ${cols.map((d) => names[d]).join(" | ")} |`, `|---|${cols.map(() => "---").join("|")}|`);
    flow.steps.forEach((s, n) => {
      const cells = cols.map((d) => {
        const steps = stepsFor(flow, d);
        const i = steps.findIndex((x) => x.id === s.id);
        if (i < 0) return "";
        const f = `${String(i + 1).padStart(2, "0")}-${s.id}-${d}`;
        if (!files.includes(`${f}.png`)) return "";
        const dark = files.includes(`${f}-dark.png`) ? `<br><a href="mocks/${flow.id}/${f}-dark.png">dark</a>` : "";
        return `<a href="mocks/${flow.id}/${f}.png"><img src="mocks/${flow.id}/${f}.png" width="${widths[d]}" alt="${flow.id} ${s.title.replace(/"/g, "")}, ${names[d]}"></a>${dark}`;
      });
      if (cells.every((c) => !c)) return;
      lines.push(`| **${n + 1}. ${s.title}**<br>${s.next.replace(/\|/g, "/")} | ${cells.join(" | ")} |`);
    });
    lines.push("");
  }
  writeFileSync(join(out, "..", "mocks.md"), `${lines.join("\n")}\n`);
}

console.log(`${count} states ${check ? "checked" : "captured"}.`);
if (!check) spawnSync("python3", [join(here, "optimize-images.py"), ...args], { stdio: "inherit" });
if (report.length) {
  console.log(`\n${report.length} with problems:\n${report.join("\n")}`);
  process.exitCode = 1;
}
