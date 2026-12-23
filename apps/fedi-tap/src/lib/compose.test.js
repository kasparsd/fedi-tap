import { describe, expect, it } from "vitest";
import {
  applyMention,
  countCharacters,
  hasMention,
  isImage,
  kindProblem,
  knownLanguage,
  languageOptions,
  leadsWithMention,
  mentionAt,
  pastedImages,
  replyChoices,
  stricterVisibility,
  toggleMention,
  tooLarge,
  usableVisibility,
  withLink,
} from "./compose.js";

const handle = "@dana@social.example";

describe("mention toggle", () => {
  it("round-trips the leading handle without changing the existing text", () => {
    const draft = "  Hello!\n\nSecond paragraph.";
    const added = toggleMention(draft, handle);
    expect(added).toBe(`${handle} ${draft}`);
    expect(leadsWithMention(added, handle)).toBe(true);
    expect(toggleMention(added, handle)).toBe(draft);
    expect(leadsWithMention(`${handle}.net Hello`, handle)).toBe(false);
  });

  it("finds the exact recipient anywhere but not in an address or longer handle", () => {
    expect(hasMention(`Hello, ${handle.toUpperCase()}.`, handle)).toBe(true);
    expect(hasMention(`mail${handle} or https://example.net/?q=${handle}`, handle)).toBe(false);
    expect(hasMention(`${handle}.net`, handle)).toBe(false);
  });
});

describe("withLink", () => {
  it("makes a link the whole of an empty draft", () => {
    expect(withLink("", "https://blog.example/a")).toBe("https://blog.example/a\n\n");
    expect(withLink("  \n", "https://blog.example/a")).toBe("https://blog.example/a\n\n");
  });

  it("keeps what was written above the link", () => {
    expect(withLink("Worth a read  \n", "https://blog.example/a")).toBe(
      "Worth a read\n\nhttps://blog.example/a\n\n",
    );
  });
});

describe("languages", () => {
  it("offers ISO 639-1 codes with names, sorted", () => {
    const options = languageOptions("en");
    expect(options.find((option) => option.code === "lv").name).toBe("Latvian");
    const names = options.map((option) => option.name);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, "en")));
  });

  it("knows which codes it offers", () => {
    expect(knownLanguage("en")).toBe(true);
    expect(knownLanguage("eng")).toBe(false);
    expect(knownLanguage("")).toBe(false);
  });
});

describe("usableVisibility", () => {
  const all = ["public", "unlisted", "private", "direct"];

  it("keeps what was chosen when it can be sent", () => {
    expect(usableVisibility("private", all, "public")).toBe("private");
  });

  it("narrows, never widens, while something narrow enough can be sent", () => {
    expect(usableVisibility("unlisted", ["public", "private"], "public")).toBe("private");
  });

  it("falls back only when nothing was chosen", () => {
    expect(usableVisibility(null, all, "public")).toBe("public");
    expect(usableVisibility("nonsense", all, "public")).toBe("public");
  });

  it("gives nothing rather than show a post to more people than were chosen", () => {
    expect(usableVisibility("direct", ["public", "unlisted", "private"], "public")).toBe(null);
    expect(usableVisibility("private", ["public"], "public")).toBe(null);
  });
});

describe("replyChoices", () => {
  const api = ["public", "unlisted", "private"];

  it("offers the post's visibility and narrower", () => {
    expect(replyChoices("unlisted", "unlisted", api)).toEqual(["unlisted", "private"]);
  });

  it("offers the post's even when the reply starts narrower", () => {
    expect(replyChoices("public", "private", api)).toEqual(["public", "unlisted", "private"]);
  });

  it("always offers where the reply starts", () => {
    expect(replyChoices("direct", "direct", api)).toEqual(["direct"]);
  });
});

describe("countCharacters", () => {
  it("counts what a person sees as one character as one", () => {
    expect(countCharacters("Hello")).toBe(5);
    expect(countCharacters("😀😀")).toBe(2);
    expect(countCharacters("  padded  ")).toBe(6);
    // A base letter and a combining accent, and an emoji of several code points, are one each.
    expect(countCharacters("e\u0301".repeat(300))).toBe(300);
    expect(countCharacters("👨‍👩‍👧")).toBe(1);
    expect(countCharacters("🇱🇻🇱🇻")).toBe(2);
  });

  it("counts every link as the same length, whatever its own", () => {
    expect(countCharacters("See https://example.com/a/very/long/path?with=query#and-more")).toBe(
      27,
    );
    expect(countCharacters("https://a.example http://b.example/x", 10)).toBe(21);
  });

  it("counts a mention as its user name, not its server", () => {
    expect(countCharacters("@dana@social.example hello")).toBe(11);
    expect(countCharacters("hi @dana and @zed@other.example")).toBe(17);
    // An address in the middle of a word is not a mention.
    expect(countCharacters("mail me@example.com")).toBe(19);
  });
});

describe("what the server takes", () => {
  const limits = { imageBytes: 2 * 1048576, mimeTypes: ["image/png", "image/jpeg"] };
  const file = (name, type, size) => ({ name, type, size });

  it("knows a file that is too large, which can still be added", () => {
    const big = file("big.png", "image/png", 3 * 1048576);
    expect(tooLarge(big, limits)).toBe(true);
    expect(kindProblem(big, limits)).toBe("");
    expect(tooLarge(file("ok.png", "image/png", 2 * 1048576), limits)).toBe(false);
    expect(tooLarge(big, undefined)).toBe(false);
  });

  it("names a kind the server doesn't take", () => {
    expect(kindProblem(file("a.heic", "image/heic", 100), limits)).toBe(
      "a.heic is a HEIC image, which your server doesn’t take.",
    );
  });

  it("lets a kind through when it is taken, unknown, or the server has stated nothing", () => {
    expect(kindProblem(file("ok.png", "image/png", 100), limits)).toBe("");
    expect(kindProblem(file("a.heic", "image/heic", 100), undefined)).toBe("");
    expect(kindProblem(file("x", "", 100), limits)).toBe("");
  });
});

describe("stricterVisibility", () => {
  it("picks the narrower of the post's and the account's own", () => {
    expect(stricterVisibility("public", "private")).toBe("private");
    expect(stricterVisibility("private", "public")).toBe("private");
    expect(stricterVisibility("unlisted", "unlisted")).toBe("unlisted");
    expect(stricterVisibility("direct", "public")).toBe("direct");
    expect(stricterVisibility("public", "direct")).toBe("direct");
  });

  it("ignores one that is missing or unknown", () => {
    expect(stricterVisibility("public", undefined)).toBe("public");
    expect(stricterVisibility(undefined, "private")).toBe("private");
    expect(stricterVisibility("nonsense", "unlisted")).toBe("unlisted");
    expect(stricterVisibility(undefined, undefined)).toBeUndefined();
  });
});

describe("isImage", () => {
  it("accepts images only", () => {
    expect(isImage({ type: "image/png" })).toBe(true);
    expect(isImage({ type: "application/pdf" })).toBe(false);
    expect(isImage(null)).toBe(false);
  });
});

describe("pastedImages", () => {
  const png = { name: "shot.png", type: "image/png" };
  const pdf = { name: "notes.pdf", type: "application/pdf" };
  const clipboard = (files, text = "") => ({ files, getData: () => text });

  it("takes the images", () => {
    expect(pastedImages(clipboard([png, pdf]))).toEqual([png]);
  });

  it("leaves a paste of words alone, though a picture of them came along", () => {
    expect(pastedImages(clipboard([png], "Hello there"))).toEqual([]);
  });

  it("does not count a copied file's own name as words", () => {
    expect(pastedImages(clipboard([png, pdf], "shot.png\rnotes.pdf"))).toEqual([png]);
  });

  it("finds nothing in a paste without images", () => {
    expect(pastedImages(clipboard([], "Hello"))).toEqual([]);
    expect(pastedImages(clipboard([pdf]))).toEqual([]);
    expect(pastedImages(null)).toEqual([]);
  });
});

describe("mentionAt", () => {
  it("finds the name being typed at the caret, not an email address", () => {
    expect(mentionAt("Hi @bo", 6)).toEqual({ query: "bo", start: 3, end: 6 });
    expect(mentionAt("@dana@soc", 9)?.query).toBe("dana@soc");
    expect(mentionAt("me@example.com", 14)).toBeNull();
    expect(mentionAt("Hi @b", 5)).toBeNull();
    expect(mentionAt("Hi @bob", 6)).toBeNull();
  });

  it("is replaced by the handle and one space", () => {
    const typed = mentionAt("@bo there", 3);
    expect(applyMention("@bo there", typed, "@bob.test")).toEqual({
      text: "@bob.test there",
      caret: 10,
    });
  });
});
