// The FediTap mark (⁂) as one geometric definition, and a generator for every icon derived from it.
// Run with `npm run icons`. See tools/icons/README.md.
import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
const abs = (path) => join(root, path);

// Geometry on the 512 grid of the web icon. Three five-armed asterisks, one on top and two below,
// each with an arm pointing straight up and four more at 72° steps.
export const BLUE = "#00a6f5";
export const MARK = {
  centres: [
    [256, 182],
    [172, 322],
    [340, 322],
  ],
  arms: 5,
  firstAngle: -90, // degrees, 0 = right, so -90 = up
  armLength: 58, // centre to the middle of the round cap
  strokeWidth: 24,
};
// Thicker arms for 16–32 px toolbar glyphs, where 24 of 512 would be a hairline.
export const MARK_SMALL = { ...MARK, armLength: 60, strokeWidth: 40 };

const n = (value) => Number(value.toFixed(2));
const rad = (deg) => (deg * Math.PI) / 180;

// One arm: its start, its end and its direction.
function arms(mark, centres = mark.centres) {
  return centres.flatMap(([cx, cy]) =>
    Array.from({ length: mark.arms }, (_, i) => {
      const a = rad(mark.firstAngle + (360 / mark.arms) * i);
      return {
        x0: cx,
        y0: cy,
        x1: cx + mark.armLength * Math.cos(a),
        y1: cy + mark.armLength * Math.sin(a),
        a,
      };
    }),
  );
}

// A filled capsule: the arm with its stroke and round caps turned into a closed path. All arms wind
// the same way, so overlapping capsules fill as a union.
function capsule({ x0, y0, x1, y1, a }, r) {
  const nx = -Math.sin(a) * r;
  const ny = Math.cos(a) * r;
  const p = (x, y) => `${n(x)} ${n(y)}`;
  return (
    `M${p(x0 + nx, y0 + ny)}L${p(x1 + nx, y1 + ny)}A${n(r)} ${n(r)} 0 0 0 ${p(x1 - nx, y1 - ny)}` +
    `L${p(x0 - nx, y0 - ny)}A${n(r)} ${n(r)} 0 0 0 ${p(x0 + nx, y0 + ny)}Z`
  );
}

// The path data of the mark (or some of its asterisks, by index), transformed to place it.
export function markPath(mark, { asterisks = [0, 1, 2], scale = 1, dx = 0, dy = 0 } = {}) {
  const place = ([x, y]) => [x * scale + dx, y * scale + dy];
  const centres = asterisks.map((i) => mark.centres[i]);
  const placed = arms(mark, centres).map((arm) => {
    const [x0, y0] = place([arm.x0, arm.y0]);
    const [x1, y1] = place([arm.x1, arm.y1]);
    return { x0, y0, x1, y1, a: arm.a };
  });
  return placed.map((arm) => capsule(arm, (mark.strokeWidth / 2) * scale)).join("");
}

// Bounding box of the mark, caps included.
export function markBounds(mark, asterisks = [0, 1, 2]) {
  const r = mark.strokeWidth / 2;
  const points = arms(
    mark,
    asterisks.map((i) => mark.centres[i]),
  ).flatMap((a) => [
    [a.x0, a.y0],
    [a.x1, a.y1],
  ]);
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  return {
    x0: Math.min(...xs) - r,
    y0: Math.min(...ys) - r,
    x1: Math.max(...xs) + r,
    y1: Math.max(...ys) + r,
  };
}

// A mark fitted into a box: scale and offset that centre its bounds on (cx, cy) at a given width.
function fitMark(mark, width, cx, cy) {
  const b = markBounds(mark);
  const scale = width / (b.x1 - b.x0);
  return {
    scale,
    dx: cx - ((b.x0 + b.x1) / 2) * scale,
    dy: cy - ((b.y0 + b.y1) / 2) * scale,
  };
}

const svg = (viewBox, body, size) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}"${size ? ` width="${size}" height="${size}"` : ""}>${body}</svg>\n`;

function write(path, text) {
  mkdirSync(dirname(abs(path)), { recursive: true });
  writeFileSync(abs(path), text);
}

// ── The web icon: white strokes on the brand blue, as before ──────────────────────────────────────
function webIcon() {
  const lines = arms(MARK)
    .map((a, i) => {
      const [cx, cy] = MARK.centres[Math.floor(i / MARK.arms)];
      return `    <line x1="${cx}" y1="${cy}" x2="${a.x1.toFixed(1)}" y2="${a.y1.toFixed(1)}"/>`;
    })
    .join("\n");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="${BLUE}"/>
  <g stroke="#fff" stroke-width="${MARK.strokeWidth}" stroke-linecap="round">
${lines}
  </g>
</svg>
`;
}

// ── The glyph: the mark alone, filled capsules, black on transparent ──────────────────────────────
function glyph() {
  const b = markBounds(MARK);
  const pad = 8;
  const box = [b.x0 - pad, b.y0 - pad, b.x1 - b.x0 + 2 * pad, b.y1 - b.y0 + 2 * pad]
    .map(n)
    .join(" ");
  return svg(box, `<path fill="#000" d="${markPath(MARK)}"/>`);
}

// ── The app icon: Icon Composer document on a 1024 canvas ─────────────────────────────────────────
// The web mark's 302×269 bounds become 700 wide (a little heavier than the web icon, within the
// safe area), centred on the canvas.
const APP_WIDTH = 700;
const hex = (c) => [1, 3, 5].map((i) => Number.parseInt(c.slice(i, i + 2), 16) / 255);
const srgb = (c) =>
  `srgb:${hex(c)
    .map((v) => v.toFixed(4))
    .join(",")},1.0000`;
const gradient = (top, bottom) => ({ "linear-gradient": [srgb(top), srgb(bottom)] });
const grey = (v) => ({ solid: `gray:${v.toFixed(3)},1.000` });

function appIconLayer(asterisks) {
  const f = fitMark(MARK, APP_WIDTH, 512, 512);
  return svg(
    "0 0 1024 1024",
    `<path fill="#fff" d="${markPath(MARK, { asterisks, ...f })}"/>`,
    1024,
  );
}

function appIconJson() {
  const group = (name, image, whiteTop, greyValue) => ({
    name,
    layers: [
      {
        "image-name": `${image}.svg`,
        name: image,
        glass: true,
        "fill-specializations": [
          { value: { "linear-gradient": [srgb(whiteTop[0]), srgb(whiteTop[1])] } },
          { appearance: "dark", value: { "linear-gradient": [srgb("#e6f5ff"), srgb("#a9d9f7")] } },
          { appearance: "tinted", value: grey(greyValue) },
        ],
      },
    ],
    shadow: { kind: "neutral", opacity: 0.4 },
    specular: true,
    translucency: { enabled: true, value: 0.15 },
  });
  return {
    "fill-specializations": [
      { value: gradient("#2db8ff", "#0092e0") },
      { appearance: "dark", value: gradient("#0f2433", "#04090e") },
    ],
    groups: [
      group("Top", "top", ["#ffffff", "#f1f9ff"], 1.0),
      group("Bottom", "bottom", ["#ffffff", "#f1f9ff"], 0.85),
    ],
    "supported-platforms": { squares: "shared" },
  };
}

// ── Toolbar and control glyphs on a 64 grid ───────────────────────────────────────────────────────
const TOOLBAR_WIDTH = 56;
function toolbarMark(fill) {
  // Leave the top-right corner for the badge: the mark sits low and left of centre by a pixel.
  const f = fitMark(MARK_SMALL, TOOLBAR_WIDTH, 32, 36);
  return `<path fill="${fill}" d="${markPath(MARK_SMALL, f)}"/>`;
}

function badge(fill, content) {
  return `<rect x="38" y="0" width="26" height="19" rx="9.5" fill="${fill}"/>${content}`;
}
const badgeText = (text, size = 15) =>
  `<text x="51" y="14.2" text-anchor="middle" font-family="-apple-system, 'SF Pro Text', Helvetica, Arial, sans-serif" font-size="${size}" font-weight="700" fill="#fff">${text}</text>`;
const check =
  '<path d="M44 9.8l4.2 4 7.6-8" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>';

function toolbarGlyphs() {
  const accent = BLUE;
  const dark = "#0071b3";
  const v = (body) => svg("0 0 64 64", body);
  return {
    "toolbar.svg": v(toolbarMark("#000")),
    "toolbar-accent.svg": v(toolbarMark(accent)),
    "toolbar-badge-post.svg": v(toolbarMark(accent) + badge(dark, badgeText("P"))),
    "toolbar-badge-profile.svg": v(toolbarMark(accent) + badge(dark, badgeText("@"))),
    "toolbar-done.svg": v(toolbarMark(accent) + badge("#2fb24f", check)),
    "toolbar-error.svg": v(toolbarMark("#8e8e93") + badge("#e8890c", badgeText("!", 16))),
  };
}

// The Control Center control: the mark with a pencil in the empty top-right corner.
function control() {
  const f = fitMark(MARK_SMALL, 44, 24, 41);
  const pencil =
    '<g transform="translate(52 12) rotate(45) scale(1.05)" fill="#000"><rect x="-4.5" y="-13" width="9" height="5" rx="2.5"/><rect x="-4.5" y="-6.5" width="9" height="12.5"/><path d="M-4.5 7.5h9L0 14z"/></g>';
  return svg("0 0 64 64", `<path fill="#000" d="${markPath(MARK_SMALL, f)}"/>${pencil}`);
}

// ── Write everything ──────────────────────────────────────────────────────────────────────────────
write("tools/icons/icon.svg", webIcon());
write("tools/icons/glyph.svg", glyph());

const iconDir = "apps/apple/Resources/AppIcon.icon";
write(`${iconDir}/Assets/top.svg`, appIconLayer([0]));
write(`${iconDir}/Assets/bottom.svg`, appIconLayer([1, 2]));
write(`${iconDir}/icon.json`, `${JSON.stringify(appIconJson(), null, 2)}\n`);

const glyphs = toolbarGlyphs();
for (const [name, text] of Object.entries(glyphs))
  write(`apps/apple/Resources/Glyphs/${name}`, text);
write("apps/apple/Resources/Glyphs/control.svg", control());

// Copies for the mocks, which serve apps/mocks/public as is.
mkdirSync(abs("apps/mocks/public/icons"), { recursive: true });
copyFileSync(abs("tools/icons/glyph.svg"), abs("apps/mocks/public/icons/glyph.svg"));
for (const name of [...Object.keys(glyphs), "control.svg"]) {
  copyFileSync(abs(`apps/apple/Resources/Glyphs/${name}`), abs(`apps/mocks/public/icons/${name}`));
}
