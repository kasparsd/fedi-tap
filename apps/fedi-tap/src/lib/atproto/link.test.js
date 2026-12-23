import { describe, expect, it } from "vitest";
import { atIdentifier, handleLink, parseAtLink } from "./link.js";

const did = "did:plc:z72i7hdynmk6r22z27h6tvur";

describe("atIdentifier", () => {
  it("accepts handles and DIDs, and lower-cases handles", () => {
    expect(atIdentifier("@Bsky.App")).toBe("bsky.app");
    expect(atIdentifier(did)).toBe(did);
    expect(atIdentifier("did:web:example.com")).toBe("did:web:example.com");
  });

  it("refuses other text", () => {
    for (const value of ["alice", "alice@example.com", "did:plc:short", "a b.example", "", null]) {
      expect(atIdentifier(value)).toBeNull();
    }
  });
});

describe("parseAtLink", () => {
  it("reads a profile and a post on a web client", () => {
    expect(parseAtLink("https://bsky.app/profile/bsky.app")).toEqual({ actor: "bsky.app" });
    expect(parseAtLink(`https://bsky.app/profile/${did}/post/3l6oveex3ii2l`)).toEqual({
      actor: did,
      rkey: "3l6oveex3ii2l",
    });
    expect(parseAtLink("https://bsky.app/profile/bsky.app/post/3l6oveex3ii2l/")).toEqual({
      actor: "bsky.app",
      rkey: "3l6oveex3ii2l",
    });
  });

  it("reads at:// addresses", () => {
    expect(parseAtLink(`at://${did}`)).toEqual({ actor: did });
    expect(parseAtLink("at://bsky.app/app.bsky.feed.post/3l6oveex3ii2l")).toEqual({
      actor: "bsky.app",
      rkey: "3l6oveex3ii2l",
    });
  });

  it("refuses other pages, hosts and records", () => {
    for (const value of [
      "https://bsky.app/",
      "https://bsky.app/profile/",
      "https://bsky.app/profile/bsky.app/feed/whats-hot",
      "https://bsky.app/profile/bsky.app/post/a/b",
      "https://example.com/profile/bsky.app",
      "http://bsky.app/profile/bsky.app",
      "at://bsky.app/app.bsky.feed.like/3l6oveex3ii2l",
      "at://bsky.app/app.bsky.feed.post/a/b",
      "https://mastodon.social/@alice",
      "",
      undefined,
    ]) {
      expect(parseAtLink(value)).toBeNull();
    }
  });
});

describe("handleLink", () => {
  it("reads a handle written with an @, and nothing else", () => {
    expect(handleLink(" @Alice.Example.com ")).toBe("https://bsky.app/profile/alice.example.com");
    for (const text of [
      "alice.example.com",
      "@alice@example.com",
      "@alice",
      "https://example.com",
    ]) {
      expect(handleLink(text)).toBeNull();
    }
  });
});
