import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { fakeFetch } from "../test-helpers.js";

// Reading HTML needs a browser's parser, which these tests don't have.
vi.mock("./text.js", async (original) => ({
  ...(await original()),
  plainText: (html) => String(html ?? "").replace(/<[^>]*>/g, ""),
}));

let activityKey;
let backendFor;
let can;
let previewLink;

beforeAll(async () => {
  // The store, which the backends load, reads the page address when it loads.
  vi.stubGlobal("location", new URL("https://page.example/app/"));
  ({ activityKey, backendFor, can, previewLink } = await import("./backend.js"));
});

const HOME = "https://home.example";

afterEach(() => vi.unstubAllGlobals());

describe("backendFor", () => {
  it("picks the backend by account type and knows no other", () => {
    expect(backendFor({ type: "mastodon" }).type).toBe("mastodon");
    expect(backendFor({ type: "activitypub" }).type).toBe("activitypub");
    expect(backendFor({})).toBeUndefined();
  });
});

describe("activityKey", () => {
  const post = {
    id: "https://social.example/notes/1",
    author: "https://social.example/users/dana",
  };

  it("keys a follow by the author and other actions by the post", () => {
    expect(activityKey("me", post, "follow")).toBe(`me ${post.author} follow`);
    expect(activityKey("me", post, "like")).toBe(`me ${post.id} like`);
  });
});

describe("can", () => {
  it("offers bookmarks and images through the Mastodon API only", () => {
    expect(can({ type: "mastodon" }, "bookmark")).toBe(true);
    expect(can({ type: "mastodon" }, "images")).toBe(true);
    expect(can({ type: "activitypub" }, "bookmark")).toBe(false);
    expect(can({ type: "activitypub" }, "images")).toBe(false);
    expect(can(null, "bookmark")).toBe(false);
    expect(can({ type: "mastodon" }, "anything")).toBe(false);
  });
});

describe("previewLink", () => {
  it("reads a Bluesky link through the atproto backend, not as ActivityPub", async () => {
    const did = "did:plc:z72i7hdynmk6r22z27h6tvur";
    const fetch = fakeFetch({
      "GET https://public.api.bsky.app/xrpc/app.bsky.actor.getProfile": {
        did,
        handle: "bsky.app",
        displayName: "Bluesky",
      },
    });
    vi.stubGlobal("fetch", fetch);
    const target = await previewLink("https://bsky.app/profile/bsky.app");
    expect(target).toMatchObject({ id: did, isActor: true });
    expect(fetch.calls.map((call) => call.url.hostname)).toEqual(["public.api.bsky.app"]);
  });

  it("reads any other HTTPS link as ActivityPub", async () => {
    const fetch = fakeFetch({
      [`GET ${HOME}/notes/1`]: {
        id: `${HOME}/notes/1`,
        type: "Note",
        attributedTo: `${HOME}/users/me`,
      },
      [`GET ${HOME}/users/me`]: { id: `${HOME}/users/me`, type: "Person", name: "Me" },
    });
    vi.stubGlobal("fetch", fetch);
    expect(await previewLink(`${HOME}/notes/1`)).toMatchObject({ id: `${HOME}/notes/1` });
  });

  it("refuses an address no backend claims", async () => {
    await expect(previewLink("http://home.example/notes/1")).rejects.toThrow();
  });
});

describe("previewLink on a page that isn't Fediverse data", () => {
  it("asks the other backends what the page says about itself, and reports the first failure if none know", async () => {
    vi.stubGlobal("fetch", fakeFetch({}));
    await expect(previewLink(`${HOME}/blog/hello`)).rejects.toThrow();
  });
});
