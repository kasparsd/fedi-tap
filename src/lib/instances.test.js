import { describe, expect, it } from "vitest";
import instances from "../data/instances.json";
import { suggest } from "./instances.js";
import { instanceOrigin } from "./url.js";

describe("the server list", () => {
  it("holds plain, unique, lower-case domains", () => {
    expect(new Set(instances).size).toBe(instances.length);
    for (const name of instances) {
      expect(name).toMatch(/^[a-z0-9-]+(\.[a-z0-9-]+)+$/u);
      expect(instanceOrigin(name)).toBe(`https://${name}`);
    }
  });
});

describe("suggest", () => {
  it("offers nothing for nothing", () => {
    expect(suggest("")).toEqual([]);
    expect(suggest("@you")).toEqual([]);
    expect(suggest("https://mast")).toEqual([]);
  });

  it("completes a server name, most popular first, prefixes before other matches", () => {
    const found = suggest("mastodon.");
    expect(found[0]).toBe("mastodon.social");
    expect(found).toContain("mastodon.online");
    expect(suggest("social")[0]).toBe("social.vivaldi.net");
  });

  it("completes the server of a full address and keeps the username", () => {
    expect(suggest("@you@mastodon.s")).toEqual(["@you@mastodon.social"]);
    expect(suggest("you@")[0]).toBe("you@mastodon.social");
  });

  it("stops offering a server that is already typed in full", () => {
    expect(suggest("mastodon.social")).not.toContain("mastodon.social");
  });

  it("is limited", () => {
    expect(suggest("m", 3)).toHaveLength(3);
  });
});

describe("instanceOrigin", () => {
  it("accepts a domain or a front-page link", () => {
    expect(instanceOrigin("mastodon.social")).toBe("https://mastodon.social");
    expect(instanceOrigin(" https://Mastodon.social/ ")).toBe("https://mastodon.social");
    expect(instanceOrigin("https://mastodon.social")).toBe("https://mastodon.social");
  });

  it("refuses addresses, profile links and nonsense", () => {
    for (const value of [
      "@me@mastodon.social",
      "me@mastodon.social",
      "https://mastodon.social/@me",
      "https://mastodon.social/?a=1",
      "http://mastodon.social",
      "mastodon",
      "mastodon.social/@me",
      "",
    ]) {
      expect(instanceOrigin(value)).toBeNull();
    }
  });
});
