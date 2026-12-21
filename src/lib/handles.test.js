import { describe, expect, it } from "vitest";
import { applySwaps, handlesIn, splitHandles, undoSwaps } from "./handles.js";

describe("handlesIn", () => {
  it("finds handles of both forms once, in order", () => {
    expect(
      handlesIn("Hi @dana@social.example and @sam.bsky.social, @dana@social.example again"),
    ).toEqual(["@dana@social.example", "@sam.bsky.social"]);
  });

  it("skips emails, URLs, bare names and trailing punctuation", () => {
    expect(handlesIn("mail me@example.com or https://x.test/@a.b @alice")).toEqual([]);
    expect(handlesIn("(@sam.bsky.social).")).toEqual(["@sam.bsky.social"]);
  });
});

describe("applySwaps and undoSwaps", () => {
  const swaps = { "@dana@social.example": "@dana.bsky.social" };
  it("writes the replacement in place of the handle", () => {
    expect(applySwaps("Thanks @dana@social.example!", swaps)).toBe("Thanks @dana.bsky.social!");
    expect(applySwaps("Thanks @sam.bsky.social", swaps)).toBe("Thanks @sam.bsky.social");
  });

  it("goes back to the handle that was written", () => {
    expect(undoSwaps("Thanks @dana.bsky.social, again", swaps)).toBe(
      "Thanks @dana@social.example, again",
    );
  });

  it("changes nothing without replacements", () => {
    expect(applySwaps("@a@b.c", {})).toBe("@a@b.c");
    expect(undoSwaps("@a@b.c", undefined)).toBe("@a@b.c");
  });
});

describe("splitHandles", () => {
  it("cuts the text at its handles", () => {
    expect(splitHandles("Hi @sam.bsky.social, thanks")).toEqual([
      { text: "Hi ", handle: false },
      { text: "@sam.bsky.social", handle: true },
      { text: ", thanks", handle: false },
    ]);
    expect(splitHandles("none")).toEqual([{ text: "none", handle: false }]);
    expect(splitHandles("")).toEqual([]);
  });
});
