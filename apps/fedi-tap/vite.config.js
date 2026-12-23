import { svelte } from "@sveltejs/vite-plugin-svelte";
import { defineConfig } from "vite";
import { RELAY_PATH } from "./tools/mock-nostr.js";
import { certificate, mockServer, PORT } from "./tools/mock-server.js";

// The published page may only load its own script and stylesheet and talk to HTTPS servers and
// secure WebSockets (Nostr relays). It submits
// no form (sign-in leaves through a script redirect). Added to the built page only: the dev server
// injects inline styles for hot reload.
const CSP = [
  "default-src 'none'",
  // Remote images are for the connected accounts' own photos; post authors stay text-only.
  "img-src 'self' https:",
  "manifest-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "connect-src https: wss:",
  "form-action 'none'",
  "base-uri 'none'",
  "object-src 'none'",
  // Nothing may reach an HTML sink as a plain string. Svelte makes its templates through its own
  // policy; text.js has one for the fallback that parses server HTML into an inert document.
  "require-trusted-types-for 'script'",
  "trusted-types svelte-trusted-html feditap-plain-text",
].join("; ");

function contentSecurityPolicy() {
  return {
    name: "feditap-csp",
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
}

const server = {
  port: PORT,
  strictPort: true,
  host: process.env.HOST ?? "localhost",
  https: certificate(),
  // The mock answers its own CORS (any origin), so the published page can use it (see PAGE in tools/mock-server.js).
  cors: false,
  // A name other than localhost (PUBLIC_HOST, as a phone or the atproto end-to-end tests use) is allowed.
  allowedHosts: process.env.PUBLIC_HOST ? true : undefined,
  watch: process.env.POLL ? { usePolling: true } : undefined,
};

export default defineConfig(({ mode }) => {
  // The dev server reads Nostr from the mock's relay; `VITE_NOSTR_RELAY= npm run dev` reads the public
  // ones. A build reads the public relays unless the variable names one (the end-to-end tests do).
  if (mode === "development") {
    process.env.VITE_NOSTR_RELAY ??= `wss://${process.env.PUBLIC_HOST || "localhost"}:${PORT}${RELAY_PATH}`;
  }
  return {
    // Relative URLs, so the page works under any path (GitHub Pages serves it at /fedi-tap/).
    base: "./",
    plugins: [svelte(), mockServer(), contentSecurityPolicy()],
    build: {
      // No data: URIs (img-src is 'self') and no inline polyfill.
      assetsInlineLimit: 0,
      modulePreload: { polyfill: false },
      // The published folder is at the root of the repository; the docs build adds docs/ to it.
      outDir: "../../dist",
      emptyOutDir: true,
    },
    server,
    preview: {
      port: PORT,
      strictPort: true,
      host: server.host,
      https: server.https,
      cors: false,
      allowedHosts: server.allowedHosts,
    },
    test: { include: ["src/**/*.test.js"] },
  };
});
