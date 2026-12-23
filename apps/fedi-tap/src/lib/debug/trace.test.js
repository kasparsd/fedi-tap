import { afterEach, expect, test, vi } from "vitest";
import { clear, entries, readable, record, traced } from "./trace.js";

afterEach(() => {
  vi.unstubAllGlobals();
  clear();
});

/** Stubs `fetch` with `fake` and records it. */
const recording = (fake) => {
  vi.stubGlobal("fetch", fake);
  record();
};

test("records each request and its answer, leaving the answer to the caller", async () => {
  recording(async (url) => {
    if (url.endsWith("/blocked")) throw new TypeError("Failed to fetch");
    return new Response("{}", { status: 404, headers: { "Content-Type": "text/html" } });
  });
  const { error, requests } = await traced(async () => {
    const answer = await fetch("https://example.com/a", {
      headers: { Accept: "text/html", Authorization: "Bearer x" },
    });
    expect(await answer.text()).toBe("{}");
    await fetch("https://example.com/blocked");
  });
  expect(error.message).toBe("Failed to fetch");
  expect(requests).toEqual([
    expect.objectContaining({
      url: "https://example.com/a",
      accept: "text/html",
      auth: "Bearer",
      status: 404,
      body: "",
    }),
    expect.objectContaining({ failed: "blocked (CORS) or no answer" }),
  ]);
  expect(entries()).toHaveLength(2);
});

test("records requests made outside a traced run, hiding a secret in the address", async () => {
  recording(async () => new Response(""));
  await fetch("https://example.com/cb?code=abc&state=1");
  expect(entries()[0].url).toBe("https://example.com/cb?code=%28hidden%29&state=1");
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
  recording(async () => new Response(""));
  const { requests } = await traced(() =>
    fetch("https://example.com/token", {
      method: "POST",
      body: new URLSearchParams({ id: "x", refresh_token: "abc" }),
    }),
  );
  expect(requests[0].data).toBe("id=x&refresh_token=%28hidden%29");
});
