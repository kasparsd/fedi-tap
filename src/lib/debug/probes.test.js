import { expect, test, vi } from "vitest";

// The saved accounts are keyed by the page's address, read as the store loads.
vi.stubGlobal("location", new URL("https://app.example/"));
const { curlCommand, probes, purpose, report } = await import("./probes.js");

test("a web page gets no address probe, and each usable account one of its own", () => {
  const ids = probes("https://example.com/post", [
    { actor: "https://a.example/u", handle: "@a" },
    { actor: "https://b.example/u", handle: "@b", needsReauth: true },
  ]).map((probe) => probe.id);
  expect(ids).toEqual([
    "activitypub",
    "head-link",
    "atproto-page",
    "preview",
    "account-https://a.example/u",
  ]);
});

test("the report leaves account results out", () => {
  const result = { state: "found", lines: ["id: x"], requests: [] };
  const text = report("https://example.com/post", [
    { ...result, title: "Public" },
    { ...result, title: "Your server, as @me@example.org", private: true },
  ]);
  expect(text).toContain("### Public: found");
  expect(text).not.toContain("@me@example.org");
});

test("a request copies as a curl command, quoted, with no token", () => {
  expect(
    curlCommand(
      { method: "POST", url: "https://a.example/p", accept: "a/b", auth: true, data: "id=it's" },
      "https://app.example",
    ),
  ).toBe(
    [
      "curl -sS -i -X POST 'https://a.example/p'",
      "-H 'Origin: https://app.example'",
      "-H 'Accept: a/b'",
      "-H 'Authorization: Bearer YOUR_TOKEN'",
      "--data-raw 'id=it'\\''s'",
    ].join(" \\\n  "),
  );
});

test("each request says what it is for", () => {
  const get = (url, accept = "") => purpose({ method: "GET", url, accept });
  expect(get("https://cardyb.bsky.app/v1/extract?url=x")).toMatch("card service");
  expect(get("https://plc.directory/did:plc:abc")).toMatch("server that holds");
  expect(get("https://a.example/p", "application/activity+json")).toMatch("for ActivityPub");
  expect(get("https://a.example/p", "text/html")).toMatch("web page");
});
