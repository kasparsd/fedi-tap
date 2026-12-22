// URL-hash state for the gallery: `#/flow/F2/step/3?device=iphone&theme=dark&dt=xxxl`, `#/screens?device=iphone`.
// Every step is linkable. `bare=1` shows only the device (used by the screenshot script); `instant=1` turns off
// timers and motion.
import { FLOWS } from "../flows/index.js";

export const DT = /** @type {const} */ ({ default: 1, xxxl: 1.35, ax3: 1.94 });

export const route = $state({
  view: /** @type {'flow'|'screens'} */ ("flow"),
  flow: "F1",
  step: 1,
  device: /** @type {'iphone'|'ipad'|'mac'} */ ("iphone"),
  theme: /** @type {'light'|'dark'} */ ("light"),
  dt: /** @type {keyof typeof DT} */ ("default"),
  bare: false,
  instant: false,
});

function parse() {
  const raw = location.hash.replace(/^#/, "");
  const [path, query = ""] = raw.split("?");
  const q = new URLSearchParams(query);
  const m = path.match(/^\/flow\/(F\d+)(?:\/step\/(\d+))?/);
  if (path.startsWith("/screens")) route.view = "screens";
  else {
    route.view = "flow";
    if (m && FLOWS.some((f) => f.id === m[1])) {
      route.flow = m[1];
      route.step = Math.max(1, Number(m[2] ?? 1));
    }
  }
  const dev = q.get("device");
  if (dev === "iphone" || dev === "ipad" || dev === "mac") route.device = dev;
  route.theme = q.get("theme") === "dark" ? "dark" : "light";
  const dt = q.get("dt");
  route.dt = dt && dt in DT ? /** @type {keyof typeof DT} */ (dt) : "default";
  route.bare = q.get("bare") === "1";
  route.instant = q.get("instant") === "1";
}

function write() {
  const q = new URLSearchParams();
  q.set("device", route.device);
  if (route.theme === "dark") q.set("theme", "dark");
  if (route.dt !== "default") q.set("dt", route.dt);
  if (route.bare) q.set("bare", "1");
  if (route.instant) q.set("instant", "1");
  const path = route.view === "screens" ? "/screens" : `/flow/${route.flow}/step/${route.step}`;
  const next = `#${path}?${q}`;
  if (location.hash !== next) history.replaceState(null, "", next);
}

/** @param {Partial<typeof route>} patch */
export function go(patch) {
  Object.assign(route, patch);
  write();
}

export function initRouter() {
  parse();
  window.addEventListener("hashchange", parse);
  write();
}
