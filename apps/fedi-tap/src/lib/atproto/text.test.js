import { describe, expect, it } from "vitest";
import { countPost, facetsOf, tooLong } from "./text.js";

const dids = { "alice.test": "did:plc:alice" };
const lookup = async (handle) => dids[handle] ?? null;
const slice = (text, facet) =>
  new TextDecoder().decode(
    new TextEncoder().encode(text).slice(facet.index.byteStart, facet.index.byteEnd),
  );

describe("facetsOf", () => {
  it("marks a link, without the punctuation that ends the sentence", async () => {
    const text = "See https://example.com/a?b=1, then (https://example.org/x).";
    const facets = await facetsOf(text, lookup);
    expect(facets.map((facet) => slice(text, facet))).toEqual([
      "https://example.com/a?b=1",
      "https://example.org/x",
    ]);
    expect(facets[0].features[0]).toEqual({
      $type: "app.bsky.richtext.facet#link",
      uri: "https://example.com/a?b=1",
    });
  });

  it("marks a mention of a handle that exists, and leaves one that doesn't", async () => {
    const text = "hi @alice.test and @nobody.test";
    const facets = await facetsOf(text, lookup);
    expect(facets).toHaveLength(1);
    expect(slice(text, facets[0])).toBe("@alice.test");
    expect(facets[0].features[0]).toEqual({
      $type: "app.bsky.richtext.facet#mention",
      did: "did:plc:alice",
    });
  });

  it("is not fooled by an email address", async () => {
    expect(await facetsOf("write to me@alice.test", lookup)).toEqual([]);
  });

  it("marks a hashtag, not a number, and not the full stop after it", async () => {
    const text = "#fedi is #1 and #open-web.";
    const facets = await facetsOf(text, lookup);
    expect(facets.map((facet) => slice(text, facet))).toEqual(["#fedi", "#open-web"]);
    expect(facets[1].features[0].tag).toBe("open-web");
  });

  it("counts bytes, not letters, so text before a facet in another script is measured in UTF-8", async () => {
    const text = "Čau 🙂 https://example.com";
    const [facet] = await facetsOf(text, lookup);
    expect(slice(text, facet)).toBe("https://example.com");
    expect(facet.index.byteStart).toBe(new TextEncoder().encode("Čau 🙂 ").length);
  });

  it("keeps the first facet where two overlap", async () => {
    const text = "https://example.com/#top";
    const facets = await facetsOf(text, lookup);
    expect(facets).toHaveLength(1);
    expect(facets[0].features[0].$type).toBe("app.bsky.richtext.facet#link");
  });
});

describe("length", () => {
  it("counts graphemes, and a link as long as it is written", () => {
    expect(countPost(" 👨‍👩‍👧 ")).toBe(1);
    expect(countPost("https://example.com/a/long/address")).toBe(34);
  });

  it("is too long by graphemes or by bytes", () => {
    expect(tooLong("a".repeat(300))).toBe(false);
    expect(tooLong("a".repeat(301))).toBe(true);
    expect(tooLong("👨‍👩‍👧".repeat(200))).toBe(true); // 200 graphemes, 5000 bytes
  });
});
