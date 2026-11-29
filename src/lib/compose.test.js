import { describe, expect, it } from "vitest";
import {
  isImage,
  knownLanguage,
  languageOptions,
  startingLanguage,
  startingVisibility,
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

  it("starts from the saved choice, else the first language of the person that is offered", () => {
    expect(startingLanguage("fr", ["en-US"])).toBe("fr");
    expect(startingLanguage("xx", ["tlh", "pt-BR", "en"])).toBe("pt");
    expect(startingLanguage(null, ["tlh"])).toBe("");
    expect(startingLanguage(null, undefined)).toBe("");
    expect(knownLanguage("en")).toBe(true);
    expect(knownLanguage("eng")).toBe(false);
  });
});

describe("startingVisibility", () => {
  const all = ["public", "unlisted", "private", "direct"];

  it("starts from the account's own setting when the API can send it", () => {
    expect(startingVisibility("private", all, "unlisted")).toBe("private");
    expect(startingVisibility("direct", ["public", "unlisted", "private"], "public")).toBe(
      "public",
    );
  });

  it("falls back to the careful default, then to the first choice", () => {
    expect(startingVisibility(undefined, all, "unlisted")).toBe("unlisted");
    expect(startingVisibility("nonsense", all, "unlisted")).toBe("unlisted");
    expect(startingVisibility(undefined, ["private"], "unlisted")).toBe("private");
  });
});

describe("isImage", () => {
  it("accepts images only", () => {
    expect(isImage({ type: "image/png" })).toBe(true);
    expect(isImage({ type: "application/pdf" })).toBe(false);
    expect(isImage(null)).toBe(false);
  });
});
