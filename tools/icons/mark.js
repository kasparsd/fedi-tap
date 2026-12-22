// The FediTap mark: three connected five-armed asterisks as one geometric definition, and a generator
// for every icon derived from it. Run with `npm run icons`; see tools/icons/README.md.
//   node tools/icons/mark.js [--out DIR]
// --out writes the tree under DIR instead of the repository.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repo = join(dirname(fileURLToPath(import.meta.url)), "../..");

function option(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
}

// Geometry on a 512 grid. Three asterisks at the corners of an equilateral triangle around the
// centroid G. Each has five arms 72° apart. One runs from the centre to G (the hub spoke) and
// stops there. The other four are as long as it takes for the arms either side of the spoke to
// meet the neighbouring star's matching arm: (side / 2) / cos 42°. The three stars join in a
// loop with the hub inside, plus outer arms.
export const BLUE = "#00a6f5";
export const G = [256, 262];
export function makeMark({ side = 140, strokeWidth = 34 } = {}) {
  const radius = side / Math.sqrt(3); // centroid to corner
  const outward = [-90, 150, 30]; // top, bottom-left, bottom-right, degrees, 0 = right
  return {
    side,
    arms: 5,
    armLength: side / 2 / Math.cos((42 * Math.PI) / 180), // ≈ 94.2 for side 140
    strokeWidth,
    g: G,
    centres: outward.map((d) => [
      G[0] + radius * Math.cos((d * Math.PI) / 180),
      G[1] + radius * Math.sin((d * Math.PI) / 180),
    ]),
    outward,
  };
}
export const MARK = makeMark();
// A touch heavier for 16–32 px toolbar glyphs; any more and the loops fill in at 16 px.
export const MARK_SMALL = makeMark({ strokeWidth: 36 });

const n = (value) => Number(value.toFixed(2));
const rad = (deg) => (deg * Math.PI) / 180;

// The mark as segments, each a stroke with round caps: { x0, y0, x1, y1, r } (r = half the width).
export function segments(mark, asterisks = [0, 1, 2]) {
  return asterisks.flatMap((index) => {
    const [cx, cy] = mark.centres[index];
    const inward = mark.outward[index] + 180;
    const hub = { x0: cx, y0: cy, x1: mark.g[0], y1: mark.g[1], r: mark.strokeWidth / 2 };
    const others = Array.from({ length: mark.arms - 1 }, (_, i) => {
      const a = rad(inward + (360 / mark.arms) * (i + 1));
      return {
        x0: cx,
        y0: cy,
        x1: cx + mark.armLength * Math.cos(a),
        y1: cy + mark.armLength * Math.sin(a),
        r: mark.strokeWidth / 2,
      };
    });
    return [...others, hub];
  });
}

// A filled capsule: the stroke with its round caps as a closed path. All capsules wind the same
// way, so overlapping ones in one path fill as a union with no seams.
function capsule({ x0, y0, x1, y1, r }) {
  const a = Math.atan2(y1 - y0, x1 - x0);
  const nx = -Math.sin(a) * r;
  const ny = Math.cos(a) * r;
  const p = (x, y) => `${n(x)} ${n(y)}`;
  return (
    `M${p(x0 + nx, y0 + ny)}L${p(x1 + nx, y1 + ny)}A${n(r)} ${n(r)} 0 0 0 ${p(x1 - nx, y1 - ny)}` +
    `L${p(x0 - nx, y0 - ny)}A${n(r)} ${n(r)} 0 0 0 ${p(x0 + nx, y0 + ny)}Z`
  );
}

// One merged path for the mark (or some of its asterisks, by index), transformed to place it.
export function markPath(mark, { asterisks = [0, 1, 2], scale = 1, dx = 0, dy = 0 } = {}) {
  return segments(mark, asterisks)
    .map((s) =>
      capsule({
        x0: s.x0 * scale + dx,
        y0: s.y0 * scale + dy,
        x1: s.x1 * scale + dx,
        y1: s.y1 * scale + dy,
        r: s.r * scale,
      }),
    )
    .join("");
}

// Bounding box of the mark, caps included.
export function markBounds(mark, asterisks = [0, 1, 2]) {
  const list = segments(mark, asterisks);
  const box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (const s of list) {
    for (const [x, y] of [
      [s.x0, s.y0],
      [s.x1, s.y1],
    ]) {
      box.x0 = Math.min(box.x0, x - s.r);
      box.y0 = Math.min(box.y0, y - s.r);
      box.x1 = Math.max(box.x1, x + s.r);
      box.y1 = Math.max(box.y1, y + s.r);
    }
  }
  return box;
}

// A mark fitted into a box: scale and offset that centre its bounds on (cx, cy) at a given width.
export function fitMark(mark, width, cx, cy) {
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

// ── The web icon: white strokes on the brand blue ─────────────────────────────────────────────────
export function webLines(mark, indent) {
  return segments(mark)
    .map(
      (s) =>
        `${indent}<line x1="${s.x0.toFixed(1)}" y1="${s.y0.toFixed(1)}" x2="${s.x1.toFixed(1)}" y2="${s.y1.toFixed(1)}"/>`,
    )
    .join("\n");
}

function webIcon() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="${BLUE}"/>
  <g stroke="#fff" stroke-width="${MARK.strokeWidth}" stroke-linecap="round">
${webLines(MARK, "    ")}
  </g>
</svg>
`;
}

// The mark group of the Open Graph image (tools/screenshots/og-image.svg), same width as before.
function ogImage(source) {
  const b = markBounds(MARK);
  const scale = 127 / (b.x1 - b.x0);
  const tx = 26 + 63.5 - ((b.x0 + b.x1) / 2) * scale;
  const ty = 211.5 - ((b.y0 + b.y1) / 2) * scale;
  const group = `<g transform="translate(${tx.toFixed(1)} ${ty.toFixed(1)}) scale(${scale.toFixed(3)})" stroke="#fff" stroke-width="${MARK.strokeWidth}" stroke-linecap="round">
${webLines(MARK, "    ")}
  </g>`;
  return source
    .replace(/<g transform="[^"]*" stroke="#fff"[\s\S]*?<\/g>/, group)
    .replace(/<!-- The .*? mark from/, "<!-- The mark from");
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
// The mark is drawn at twice its size on the 512 web icon (about 70% of the canvas, within the
// safe area), centred on its bounds. It is
// connected, so it is one layer: Liquid Glass lights it as a single piece with no seams.
export const APP_WIDTH = 2 * (markBounds(MARK).x1 - markBounds(MARK).x0);
const hex = (c) => [1, 3, 5].map((i) => Number.parseInt(c.slice(i, i + 2), 16) / 255);
const srgb = (c) =>
  `srgb:${hex(c)
    .map((v) => v.toFixed(4))
    .join(",")},1.0000`;
const gradient = (top, bottom) => ({ "linear-gradient": [srgb(top), srgb(bottom)] });
const grey = (v) => ({ solid: `gray:${v.toFixed(3)},1.000` });

function appIconLayer() {
  const f = fitMark(MARK, APP_WIDTH, 512, 512);
  return svg("0 0 1024 1024", `<path fill="#fff" d="${markPath(MARK, f)}"/>`, 1024);
}

function appIconJson() {
  return {
    "fill-specializations": [
      { value: gradient("#2db8ff", "#0092e0") },
      { appearance: "dark", value: gradient("#0f2433", "#04090e") },
    ],
    groups: [
      {
        name: "Mark",
        layers: [
          {
            "image-name": "mark.svg",
            name: "mark",
            glass: true,
            "fill-specializations": [
              { value: gradient("#ffffff", "#f1f9ff") },
              { appearance: "dark", value: gradient("#e6f5ff", "#a9d9f7") },
              { appearance: "tinted", value: grey(1.0) },
            ],
          },
        ],
        shadow: { kind: "neutral", opacity: 0.4 },
        specular: true,
        translucency: { enabled: true, value: 0.15 },
      },
    ],
    "supported-platforms": { squares: "shared" },
  };
}

// ── Toolbar and control glyphs on a 64 grid ───────────────────────────────────────────────────────
const TOOLBAR_WIDTH = 58;
function toolbarMark(fill) {
  // The mark sits low in the box, leaving the top-right corner for the badge.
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

// The Control Center control: the mark with a smaller pencil in the top-right corner.
function control() {
  const f = fitMark(MARK_SMALL, 42, 25, 41);
  const pencil =
    '<g transform="translate(53 11) rotate(45) scale(0.85)" fill="#000"><rect x="-4.5" y="-13" width="9" height="5" rx="2.5"/><rect x="-4.5" y="-6.5" width="9" height="12.5"/><path d="M-4.5 7.5h9L0 14z"/></g>';
  return svg("0 0 64 64", `<path fill="#000" d="${markPath(MARK_SMALL, f)}"/>${pencil}`);
}

// ── Write everything (only when run as a script) ──────────────────────────────────────────────────
function generate(out) {
  const abs = (path) => join(out, path);
  const write = (path, text) => {
    mkdirSync(dirname(abs(path)), { recursive: true });
    writeFileSync(abs(path), text);
  };
  write("tools/icons/icon.svg", webIcon());
  write("tools/icons/glyph.svg", glyph());
  write(
    "tools/screenshots/og-image.svg",
    ogImage(readFileSync(join(repo, "tools/screenshots/og-image.svg"), "utf8")),
  );

  const iconDir = "apps/apple/Resources/AppIcon.icon";
  write(`${iconDir}/Assets/mark.svg`, appIconLayer());
  write(`${iconDir}/icon.json`, `${JSON.stringify(appIconJson(), null, 2)}\n`);

  const glyphs = toolbarGlyphs();
  for (const [name, text] of Object.entries(glyphs))
    write(`apps/apple/Resources/Glyphs/${name}`, text);
  write("apps/apple/Resources/Glyphs/control.svg", control());

  // Copies for the mocks, which serve apps/mocks/public as is.
  mkdirSync(abs("apps/mocks/public/icons"), { recursive: true });
  copyFileSync(abs("tools/icons/glyph.svg"), abs("apps/mocks/public/icons/glyph.svg"));
  for (const name of [...Object.keys(glyphs), "control.svg"]) {
    copyFileSync(
      abs(`apps/apple/Resources/Glyphs/${name}`),
      abs(`apps/mocks/public/icons/${name}`),
    );
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  generate(resolve(option("out", repo)));
}
