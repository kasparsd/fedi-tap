import { afterEach, expect, test, vi } from "vitest";
import { traced } from "./trace.js";

afterEach(() => vi.unstubAllGlobals());

test("records each request and its answer, and puts fetch back", async () => {
  const fake = vi.fn(async (url) => {
    if (url.endsWith("/blocked")) throw new TypeError("Failed to fetch");
    return new Response("{}", { status: 404, headers: { "Content-Type": "text/html" } });
  });
  vi.stubGlobal("fetch", fake);
  const { error, requests } = await traced(async () => {
    await fetch("https://example.com/a", { headers: { Accept: "text/html", Authorization: "x" } });
    await fetch("https://example.com/blocked");
  });
  expect(error.message).toBe("Failed to fetch");
  expect(requests).toEqual([
    {
      method: "GET",
      url: "https://example.com/a",
      accept: "text/html",
      status: 404,
      type: "text/html",
    },
    {
      method: "GET",
      url: "https://example.com/blocked",
      accept: "",
      failed: "blocked (CORS) or no answer",
    },
  ]);
  expect(globalThis.fetch).toBe(fake);
});
