import { defineConfig } from "vite";
import { docsPages } from "./docs-pages.js";

// The pages load their own script and stylesheet and nothing else. Added to the built pages only:
// the dev server injects inline styles for hot reload.
const CSP = [
  "default-src 'none'",
  "img-src 'self' https:",
  "script-src 'self'",
  "style-src 'self'",
  "form-action 'none'",
  "base-uri 'none'",
  "object-src 'none'",
  "require-trusted-types-for 'script'",
  "trusted-types 'none'",
].join("; ");

const contentSecurityPolicy = {
  name: "docs-csp",
  apply: "build",
  transformIndexHtml: {
    order: "pre",
    handler: () => [
      {
        tag: "meta",
        attrs: { "http-equiv": "Content-Security-Policy", content: CSP },
        injectTo: "head-prepend",
      },
    ],
  },
};

export default defineConfig({
  base: "./",
  publicDir: false,
  plugins: [contentSecurityPolicy, docsPages(CSP)],
  build: {
    // Inside the app's published folder, as its docs/.
    outDir: "../../dist/docs",
    emptyOutDir: true,
    assetsInlineLimit: 0,
    modulePreload: { polyfill: false },
    rollupOptions: { input: "social-web.html" },
  },
});
