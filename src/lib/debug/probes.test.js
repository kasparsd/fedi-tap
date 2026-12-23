import { expect, test, vi } from "vitest";

// The saved accounts are keyed by the page's address, read as the store loads.
vi.stubGlobal("location", new URL("https://app.example/"));
const { probes, report } = await import("./probes.js");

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
