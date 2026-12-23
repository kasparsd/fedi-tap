import { afterEach, expect, test, vi } from "vitest";
import { readable, traced } from "./trace.js";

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
      auth: true,
      status: 404,
      type: "text/html",
      body: "",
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

test("shows JSON indented without tokens, and a web page as the tags of its head", () => {
  expect(readable('{"id":"x","access_token":"abc"}', "application/activity+json")).toBe(
    '{\n  "id": "x",\n  "access_token": "(hidden)"\n}',
  );
  expect(
    readable(
      '<head><title>A</title><meta name="at:me" content="x"></head><body><link></body>',
      "text/html",
    ),
  ).toBe('<title>A</title>\n<meta name="at:me" content="x">');
});

test("keeps what a request sent, hiding what signs in", async () => {
  vi.stubGlobal("fetch", async () => new Response(""));
  const { requests } = await traced(() =>
    fetch("https://example.com/token", {
      method: "POST",
      body: new URLSearchParams({ id: "x", refresh_token: "abc" }),
    }),
  );
  expect(requests[0].data).toBe("id=x&refresh_token=%28hidden%29");
});
