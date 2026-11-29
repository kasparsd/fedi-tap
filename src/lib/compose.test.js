import { describe, expect, it } from "vitest";
import {
  isImage,
  knownLanguage,
  languageOptions,
  startingLanguage,
  startingText,
} from "./compose.js";

const post = { author: "https://social.example/users/dana", mention: "@dana@social.example" };
const link = "https://social.example/@dana/1";

describe("startingText", () => {
  it("mentions the author of an opened post and adds its link", () => {
    expect(startingText({ resolved: post, resolvedFor: link, value: link })).toBe(
      `@dana@social.example ${link}\n\n`,
    );
  });

  it("mentions the author of an opened profile without a link", () => {
    const profile = { ...post, isActor: true };
    expect(startingText({ resolved: profile, resolvedFor: link, value: link })).toBe(
      "@dana@social.example\n\n",
    );
  });

  it("leaves out an author that wasn't verified", () => {
    const unverified = { author: null, mention: "" };
    expect(startingText({ resolved: unverified, resolvedFor: link, value: link })).toBe(
      `${link}\n\n`,
    );
  });

  it("keeps any other link and starts empty without one", () => {
    expect(
      startingText({ resolved: null, resolvedFor: "", value: " https://blog.example/a " }),
    ).toBe("https://blog.example/a\n\n");
    expect(startingText({ resolved: null, resolvedFor: "", value: "" })).toBe("");
    expect(startingText({ resolved: null, resolvedFor: "", value: "not a link" })).toBe("");
  });

  it("ignores an opened post once the field holds another link", () => {
    expect(
      startingText({ resolved: post, resolvedFor: link, value: "https://blog.example/a" }),
    ).toBe("https://blog.example/a\n\n");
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

describe("isImage", () => {
  it("accepts images only", () => {
    expect(isImage({ type: "image/png" })).toBe(true);
    expect(isImage({ type: "application/pdf" })).toBe(false);
    expect(isImage(null)).toBe(false);
  });
});
