import { describe, expect, it } from "vitest";
import { freeColour, handleParts, initials, photoUrl } from "./accounts.js";

describe("freeColour", () => {
  it("hands out the least-used colour, the earliest first", () => {
    expect(freeColour({})).toBe(0);
    expect(freeColour({ a: { colour: 0 }, b: { colour: 2 } })).toBe(1);
    const all = Object.fromEntries([0, 1, 2, 3, 4, 5, 6, 7].map((colour) => [colour, { colour }]));
    expect(freeColour(all)).toBe(0);
  });
});

describe("initials", () => {
  it("is one letter when that tells accounts apart", () => {
    expect(initials(["anna@social.example", "blog@anna.example"])).toEqual(["A", "B"]);
  });

  it("adds a host letter, then more of the host or name, when accounts would look alike", () => {
    expect(initials(["anna@social.example", "anna@mastodon.example"])).toEqual(["AS", "AM"]);
    const same = initials(["anna@social.example", "anna@sample.example", "alex@social.example"]);
    expect(new Set(same).size).toBe(3);
  });

  it("takes whole characters, skips punctuation and doesn't lengthen on uppercase", () => {
    expect(initials(["_bot@a.example"])).toEqual(["B"]);
    expect(initials(["ßeta@a.example"])).toEqual(["ß"]);
    expect(initials(["क्षमा@a.example"])[0]).toBe(
      [...new Intl.Segmenter().segment("क्षमा")][0].segment,
    );
    expect(initials(["___@a.example"])).toEqual(["?"]);
  });
});

describe("handleParts", () => {
  it("splits at the last @", () => {
    expect(handleParts("anna@social.example")).toEqual({ user: "anna", host: "social.example" });
  });

  it("splits a dotted handle at its first dot, unless that leaves one name", () => {
    expect(handleParts("alice.bsky.social")).toEqual({ user: "alice", host: "bsky.social" });
    expect(handleParts("example.com")).toEqual({ user: "example.com", host: "" });
    expect(handleParts("did:plc:abc")).toEqual({ user: "did:plc:abc", host: "" });
  });
});

describe("photoUrl", () => {
  const url = "https://media.example/a.png";

  it("reads a string, an image object, a link and a list", () => {
    expect(photoUrl(url)).toBe(url);
    expect(photoUrl({ type: "Image", url })).toBe(url);
    expect(photoUrl({ type: "Image", url: { type: "Link", href: url } })).toBe(url);
    expect(photoUrl([{ url: [url] }])).toBe(url);
  });

  it("ignores anything that isn't an HTTPS photo", () => {
    expect(photoUrl(undefined)).toBeUndefined();
    expect(photoUrl({ type: "Image" })).toBeUndefined();
    expect(photoUrl("http://media.example/a.png")).toBeUndefined();
    expect(photoUrl("data:image/png;base64,AAAA")).toBeUndefined();
    expect(photoUrl("https://home.example/avatars/original/missing.png")).toBeUndefined();
  });
});
