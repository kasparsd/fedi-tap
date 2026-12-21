// APPROXIMATE previews of the app icon's six appearances, for the mocks. The real Liquid Glass
// renditions come from Apple's ictool (tools/icons/render-apple-icons.py, needs a Mac with Xcode 26).
// Draws the same mark layers as AppIcon.icon in an SVG with a squircle mask, a soft shadow and glass
// highlights, and screenshots it with Playwright's Chromium at 1024 and 180 px.
// Run with `npm run icons:previews`; set CHROMIUM_PATH to use another Chromium.
import { mkdirSync } from "node:fs";
import { chromium } from "@playwright/test";
import { MARK, markBounds, markPath } from "./mark.js";

const out = new URL("../../apps/mocks/public/icons/", import.meta.url).pathname;
mkdirSync(out, { recursive: true });

// Superellipse close to Apple's continuous corner, filling the 1024 canvas.
const squircle = (() => {
  const exponent = 5;
  const points = Array.from({ length: 360 }, (_, i) => {
    const t = (i / 360) * 2 * Math.PI;
    const c = Math.cos(t);
    const s = Math.sin(t);
    const x = 512 + 512 * Math.sign(c) * Math.abs(c) ** (2 / exponent);
    const y = 512 + 512 * Math.sign(s) * Math.abs(s) ** (2 / exponent);
    return `${x.toFixed(1)} ${y.toFixed(1)}`;
  });
  return `M${points.join("L")}Z`;
})();

// The same placement as the .icon layers: 700 wide, centred.
const b = markBounds(MARK);
const scale = 700 / (b.x1 - b.x0);
const place = {
  scale,
  dx: 512 - ((b.x0 + b.x1) / 2) * scale,
  dy: 512 - ((b.y0 + b.y1) / 2) * scale,
};
const topPath = markPath(MARK, { asterisks: [0], ...place });
const bottomPath = markPath(MARK, { asterisks: [1, 2], ...place });

// One look per appearance. bg: [top, bottom]; mark: [top, bottom] fills for each group.
const looks = {
  default: {
    bg: ["#2db8ff", "#0092e0"],
    top: ["#ffffff", "#f1f9ff"],
    bottom: ["#ffffff", "#e9f5ff"],
    shadow: ["#00304f", 0.38],
    inner: ["#6cbdf0", 0.55],
    sheen: 0.22,
    rim: 0.45,
  },
  dark: {
    bg: ["#10283a", "#04090e"],
    top: ["#e6f5ff", "#b4dcf5"],
    bottom: ["#d6ecfa", "#a2d3f0"],
    shadow: ["#000", 0.55],
    inner: ["#4f93bd", 0.5],
    sheen: 0.12,
    rim: 0.22,
  },
  "clear-light": {
    bg: ["#a9bccd", "#7f98ae"],
    top: ["#ffffff", "#f6fbff"],
    bottom: ["#ffffff", "#f6fbff"],
    shadow: ["#3b536b", 0.35],
    inner: ["#9db6cc", 0.5],
    sheen: 0.45,
    rim: 0.8,
    frost: true,
  },
  "clear-dark": {
    bg: ["#46525e", "#232b33"],
    top: ["#ffffff", "#e3eef7"],
    bottom: ["#f4f9fd", "#d9e6f0"],
    shadow: ["#000", 0.5],
    inner: ["#7d93a6", 0.45],
    sheen: 0.2,
    rim: 0.4,
    frost: true,
  },
  "tinted-light": {
    bg: ["#f3f3f7", "#d2d3da"],
    top: ["#55565d", "#3c3d43"],
    bottom: ["#5f6067", "#46474d"],
    shadow: ["#2a2b33", 0.28],
    inner: ["#9a9ba3", 0.45],
    sheen: 0.4,
    rim: 0.7,
    topHighlight: 0.35,
  },
  "tinted-dark": {
    bg: ["#232327", "#0b0b0d"],
    top: ["#e1e1e6", "#b9b9c0"],
    bottom: ["#cfcfd5", "#a4a4ac"],
    shadow: ["#000", 0.6],
    inner: ["#6b6b73", 0.5],
    sheen: 0.1,
    rim: 0.18,
  },
};

function iconSvg(look, size) {
  const [shadowColour, shadowOpacity] = look.shadow;
  const [innerColour, innerOpacity] = look.inner;
  const glass = (id) => `
    <filter id="${id}" x="-10%" y="-10%" width="120%" height="125%" color-interpolation-filters="sRGB">
      <feGaussianBlur in="SourceAlpha" stdDeviation="16" result="blur"/>
      <feOffset in="blur" dy="16" result="offset"/>
      <feFlood flood-color="${shadowColour}" flood-opacity="${shadowOpacity}"/>
      <feComposite in2="offset" operator="in" result="shadow"/>
      <feOffset in="SourceAlpha" dy="-9" result="up"/>
      <feComposite in="SourceAlpha" in2="up" operator="out" result="bottomEdge"/>
      <feGaussianBlur in="bottomEdge" stdDeviation="3" result="bottomBlur"/>
      <feFlood flood-color="${innerColour}" flood-opacity="${innerOpacity}"/>
      <feComposite in2="bottomBlur" operator="in"/>
      <feComposite in2="SourceAlpha" operator="in" result="inner"/>
      <feOffset in="SourceAlpha" dy="7" result="down"/>
      <feComposite in="SourceAlpha" in2="down" operator="out" result="topEdge"/>
      <feFlood flood-color="#fff" flood-opacity="${look.topHighlight ?? 0.0}"/>
      <feComposite in2="topEdge" operator="in" result="top"/>
      <feMerge><feMergeNode in="shadow"/><feMergeNode in="SourceGraphic"/><feMergeNode in="inner"/><feMergeNode in="top"/></feMerge>
    </filter>`;
  const frost = look.frost
    ? `<rect width="1024" height="1024" fill="#fff" opacity="0.1"/><circle cx="300" cy="200" r="520" fill="url(#glow)"/>`
    : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1024 1024">
  <defs>
    <clipPath id="clip"><path d="${squircle}"/></clipPath>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${look.bg[0]}"/><stop offset="1" stop-color="${look.bg[1]}"/></linearGradient>
    <linearGradient id="top" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${look.top[0]}"/><stop offset="1" stop-color="${look.top[1]}"/></linearGradient>
    <linearGradient id="bottom" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${look.bottom[0]}"/><stop offset="1" stop-color="${look.bottom[1]}"/></linearGradient>
    <linearGradient id="sheen" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="${look.sheen}"/><stop offset="0.5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.12"/></linearGradient>
    <radialGradient id="glow"><stop offset="0" stop-color="#fff" stop-opacity="0.35"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
    <linearGradient id="rim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="${look.rim}"/><stop offset="0.35" stop-color="#fff" stop-opacity="0.05"/><stop offset="1" stop-color="#fff" stop-opacity="${look.rim * 0.35}"/></linearGradient>
    ${glass("glass")}
  </defs>
  <g clip-path="url(#clip)">
    <rect width="1024" height="1024" fill="url(#bg)"/>
    ${frost}
    <rect width="1024" height="1024" fill="url(#sheen)"/>
    <path d="${topPath}" fill="url(#top)" filter="url(#glass)"/>
    <path d="${bottomPath}" fill="url(#bottom)" filter="url(#glass)"/>
    <path d="${squircle}" fill="none" stroke="url(#rim)" stroke-width="6" transform="translate(512 512) scale(0.994) translate(-512 -512)"/>
  </g>
</svg>`;
}

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const page = await browser.newPage();
for (const size of [1024, 180]) {
  await page.setViewportSize({ width: size, height: size });
  for (const [name, look] of Object.entries(looks)) {
    await page.setContent(
      `<body style="margin:0;background:transparent">${iconSvg(look, size)}</body>`,
    );
    await page.screenshot({ path: `${out}app-icon-${name}-${size}.png`, omitBackground: true });
  }
}
await browser.close();
