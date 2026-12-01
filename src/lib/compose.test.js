import { describe, expect, it } from "vitest";
import {
  countCharacters,
  imageProblem,
  isImage,
  knownLanguage,
  languageOptions,
  replyChoices,
  stricterVisibility,
  usableVisibility,
  withLink,
} from "./compose.js";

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

  it("falls back when nothing was chosen or nothing is narrow enough", () => {
    expect(usableVisibility(null, all, "public")).toBe("public");
    expect(usableVisibility("nonsense", all, "public")).toBe("public");
    expect(usableVisibility("direct", ["public", "unlisted", "private"], "public")).toBe("public");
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

describe("imageProblem", () => {
  const limits = { imageBytes: 2 * 1048576, mimeTypes: ["image/png", "image/jpeg"] };
  const file = (name, type, size) => ({ name, type, size });

  it("names a file that is too big, with both sizes", () => {
    expect(imageProblem(file("big.png", "image/png", 3 * 1048576), limits)).toBe(
      "big.png is 3 MB; your server takes images up to 2 MB.",
    );
  });

  it("names a kind the server doesn't take", () => {
    expect(imageProblem(file("a.heic", "image/heic", 100), limits)).toBe(
      "a.heic is a HEIC image, which your server doesn’t take.",
    );
  });

  it("lets a file through when it fits, or when the server has stated nothing", () => {
    expect(imageProblem(file("ok.png", "image/png", 100), limits)).toBe("");
    expect(imageProblem(file("big.png", "image/png", 1e9), undefined)).toBe("");
    expect(imageProblem(file("x", "", 100), limits)).toBe("");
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
