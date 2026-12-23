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

test("the report has public probes and public requests only", () => {
  const get = (url, more) => ({ method: "GET", url, accept: "", status: 200, type: "", ...more });
  const result = {
    state: "found",
    lines: ["Post: @someone [x](https://evil.example) ```"],
    requests: [
      get("https://example.com/post"),
      get("https://me.example/.well-known/webfinger?resource=acct%3Ame%40me.example"),
      get("https://home.example/inbox", { auth: "Bearer" }),
      { ...get("https://home.example/outbox"), method: "POST", data: "a secret message" },
    ],
  };
  const text = report(
    "https://example.com/post",
    [
      { ...result, title: "Public" },
      { ...result, title: "Your server, as @me@me.example", private: true },
    ],
    [{ actor: "https://me.example/users/me", handle: "@me@me.example" }],
  );
  expect(text).toContain("### Public: found\n```\nPost: @someone");
  expect(text).toContain("GET https://example.com/post");
  for (const private_ of ["webfinger", "inbox", "outbox", "a secret message", "Your server"]) {
    expect(text).not.toContain(private_);
  }
});

test("a request copies as a curl command, quoted, with no token", () => {
  expect(
    curlCommand(
      {
        method: "POST",
        url: "https://a.example/p",
        accept: "a/b",
        auth: "Bearer",
        data: "id=it's",
      },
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
