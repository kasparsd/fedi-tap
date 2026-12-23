import { naddrEncode, neventEncode, npubEncode, nsecEncode } from "nostr-tools/nip19";
import { describe, expect, it } from "vitest";
import { handleLink, parseNostrLink } from "./link.js";

const KEY = "a".repeat(64);
const ID = "b".repeat(64);
const npub = npubEncode(KEY);

describe("parseNostrLink", () => {
  it("reads a bare code, a nostr: link and a web client page", () => {
    for (const link of [
      npub,
      `nostr:${npub}`,
      `https://njump.me/${npub}`,
      `https://primal.net/p/${npub}`,
    ]) {
      expect(parseNostrLink(link)).toMatchObject({ pubkey: KEY });
    }
  });

  it("keeps the author and only secure relay hints of an event", () => {
    const code = neventEncode({
      id: ID,
      author: KEY,
      relays: ["ws://plain.example", "wss://a.example"],
    });
    expect(parseNostrLink(code)).toMatchObject({
      id: ID,
      author: KEY,
      relays: ["wss://a.example"],
    });
  });

  it("reads an addressable event", () => {
    const code = naddrEncode({ kind: 30023, pubkey: KEY, identifier: "hello" });
    expect(parseNostrLink(code)).toMatchObject({ kind: 30023, author: KEY, identifier: "hello" });
  });

  it("never reads a secret key, and leaves other links alone", () => {
    const nsec = nsecEncode(new Uint8Array(32).fill(1));
    expect(parseNostrLink(nsec)).toBeNull();
    expect(handleLink(`nostr:${nsec}`)).toBeNull();
    expect(parseNostrLink(`https://example.com/${npub}`)).toBeNull();
    expect(parseNostrLink("https://njump.me/about")).toBeNull();
    expect(parseNostrLink(`${npub.slice(0, -1)}x`)).toBeNull();
  });
});

describe("handleLink", () => {
  it("turns a code into a gateway link", () => {
    expect(handleLink(` nostr:${npub} `)).toBe(`https://njump.me/${npub}`);
    expect(handleLink("@alice.example.com")).toBeNull();
  });
});
