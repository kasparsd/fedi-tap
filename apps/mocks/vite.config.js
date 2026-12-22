import { svelte } from "@sveltejs/vite-plugin-svelte";
import { defineConfig } from "vite";

// Relative base: the built mocks work from any path or straight from a static server.
export default defineConfig({
  base: "./",
  plugins: [svelte()],
  server: { port: 5190, strictPort: false },
  preview: { port: 5191, strictPort: false },
});
