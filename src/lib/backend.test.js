import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { fakeFetch, reply } from "../test-helpers.js";

// Reading HTML needs a browser's parser, which these tests don't have.
vi.mock("./text.js", async (original) => ({
  ...(await original()),
  plainText: (html) => String(html ?? "").replace(/<[^>]*>/g, ""),
}));

let activityKey;
let backendFor;
let can;
let detect;
let previewLink;

beforeAll(async () => {
  // The store, which the backends load, reads the page address when it loads.
  vi.stubGlobal("location", new URL("https://page.example/app/"));
  ({ activityKey, backendFor, can, detect, previewLink } = await import("./backend.js"));
});

const HOME = "https://home.example";
const id = new URL(`${HOME}/users/me`);

afterEach(() => vi.unstubAllGlobals());

describe("detect", () => {
  it("uses the ActivityPub API when the profile advertises it, without probing", async () => {
    const fetch = fakeFetch({});
    vi.stubGlobal("fetch", fetch);
    const backend = await detect({ id, actor: { endpoints: { proxyUrl: `${HOME}/proxy` } } });
    expect(backend.type).toBe("activitypub");
    expect(fetch.calls).toHaveLength(0);
  });

  it("falls back to a Mastodon API when the instance answers", async () => {
    const fetch = fakeFetch({ [`GET ${HOME}/api/v1/instance`]: { version: "4.3.0" } });
    vi.stubGlobal("fetch", fetch);
    const backend = await detect({ id, actor: { outbox: `${HOME}/outbox` } });
    expect(backend.type).toBe("mastodon");
    expect(fetch.calls[0].url.href).toBe(`${HOME}/api/v1/instance`);
  });

  it("tries the ActivityPub API first for a server named without an account", async () => {
    const fetch = fakeFetch({
      [`GET ${HOME}/.well-known/oauth-authorization-server`]: {
        client_id_metadata_document_supported: true,
      },
      [`GET ${HOME}/api/v1/instance`]: { version: "WordPress/7, EMA/1" },
    });
    vi.stubGlobal("fetch", fetch);
    const backend = await detect({ id: new URL(HOME), actor: null, serverOnly: true });
    expect(backend.type).toBe("activitypub");
    expect(fetch.calls.map((call) => call.url.pathname)).toEqual([
      "/.well-known/oauth-authorization-server",
    ]);
  });

  it("goes on to a Mastodon API for a server named alone that has no ActivityPub API", async () => {
    vi.stubGlobal(
      "fetch",
      fakeFetch({
        [`GET ${HOME}/.well-known/oauth-authorization-server`]: { issuer: HOME },
        [`GET ${HOME}/api/v1/instance`]: { version: "4.3.0" },
      }),
    );
    const backend = await detect({ id: new URL(HOME), actor: null, serverOnly: true });
    expect(backend.type).toBe("mastodon");
  });

  it("does not read the metadata when an account was given", async () => {
    const fetch = fakeFetch({
      [`GET ${HOME}/.well-known/oauth-authorization-server`]: {
        client_id_metadata_document_supported: true,
      },
      [`GET ${HOME}/api/v1/instance`]: { version: "4.3.0" },
    });
    vi.stubGlobal("fetch", fetch);
    expect((await detect({ id, actor: { outbox: `${HOME}/outbox` } })).type).toBe("mastodon");
  });

  it("says the server isn't supported when neither answers", async () => {
    for (const answer of [undefined, { nothing: true }, reply(500, {})]) {
      vi.stubGlobal("fetch", fakeFetch({ [`GET ${HOME}/api/v1/instance`]: answer }));
      await expect(detect({ id, actor: {} })).rejects.toThrow(
        "It has neither the ActivityPub API nor a Mastodon-compatible API.",
      );
    }
  });

  it("ignores an answer from a different origin", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        const response = reply(200, { version: "4.3.0" });
        Object.defineProperty(response, "url", { value: "https://other.example/api/v1/instance" });
        return response;
      }),
    );
    await expect(detect({ id, actor: {} })).rejects.toThrow("neither the ActivityPub API");
  });
});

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

  it("refuses an address no backend claims", () => {
    expect(() => previewLink("http://home.example/notes/1")).toThrow();
  });
});
