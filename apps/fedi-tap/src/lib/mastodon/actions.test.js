import { afterEach, describe, expect, it, vi } from "vitest";
import { fakeFetch, reply } from "../../test-helpers.js";
import { act, compose, listOutbox, resolve, undo } from "./actions.js";

// Server HTML needs a browser's DOMParser; the text itself is covered elsewhere.
vi.mock("../text.js", async (original) => ({
  ...(await original()),
  plainText: (value, limit) => (typeof value === "string" ? value.slice(0, limit) : ""),
}));

const API = "https://home.example";
const account = { api: API, token: "t1", handle: "me@home.example" };
const dana = {
  id: "77",
  username: "dana",
  acct: "dana@social.example",
  uri: "https://social.example/users/dana",
  display_name: "Dana",
};
const status = {
  id: "100",
  uri: "https://social.example/users/dana/statuses/100",
  url: "https://social.example/@dana/100",
  created_at: "2026-11-17T09:30:00Z",
  visibility: "private",
  content: "Hello",
  account: dana,
};
const search = (result) => ({ [`GET ${API}/api/v2/search`]: result });

afterEach(() => vi.unstubAllGlobals());

describe("resolve", () => {
  it("opens a status with its author, mention and visibility", async () => {
    const fetch = fakeFetch(search({ statuses: [status], accounts: [] }));
    vi.stubGlobal("fetch", fetch);
    const target = await resolve(account, "https://social.example/@dana/100");
    expect(target).toMatchObject({
      id: status.uri,
      author: dana.uri,
      mention: "@dana@social.example",
      isActor: false,
      name: "Dana",
      excerpt: "Hello",
      statusId: "100",
      accountId: "77",
      visibility: "private",
    });
    const query = fetch.calls[0].url.searchParams;
    expect(query.get("q")).toBe("https://social.example/@dana/100");
    expect(query.get("resolve")).toBe("true");
    expect(fetch.calls[0].headers.Authorization).toBe("Bearer t1");
  });

  it("opens a profile when there is no status", async () => {
    vi.stubGlobal("fetch", fakeFetch(search({ statuses: [], accounts: [dana] })));
    const target = await resolve(account, "https://social.example/users/dana");
    expect(target).toMatchObject({ isActor: true, id: dana.uri, author: dana.uri, statusId: null });
  });

  it("adds the home server's host to its own accounts", async () => {
    const mine = { ...dana, acct: "dana", uri: "https://home.example/users/dana" };
    vi.stubGlobal("fetch", fakeFetch(search({ statuses: [], accounts: [mine] })));
    const target = await resolve(account, "https://home.example/users/dana");
    expect(target.mention).toBe("@dana@home.example");
  });

  it("refuses an object from a different address than the one opened", async () => {
    vi.stubGlobal("fetch", fakeFetch(search({ statuses: [status] })));
    await expect(resolve(account, "https://other.example/@dana/100")).rejects.toThrow(
      "Your server returned something from a different address.",
    );
  });

  it("refuses an author without an HTTPS id", async () => {
    const bad = { ...status, account: { ...dana, uri: "http://social.example/users/dana" } };
    vi.stubGlobal("fetch", fakeFetch(search({ statuses: [bad] })));
    await expect(resolve(account, "https://social.example/@dana/100")).rejects.toThrow(
      "No post or profile came back.",
    );
  });

  it("explains an empty search", async () => {
    vi.stubGlobal("fetch", fakeFetch(search({ statuses: [], accounts: [] })));
    await expect(resolve(account, "https://social.example/@dana/100")).rejects.toThrow(
      "Your server can’t find it.",
    );
  });
});

const target = {
  id: status.uri,
  author: dana.uri,
  mention: "@dana@social.example",
  isActor: false,
  statusId: "100",
  accountId: "77",
  visibility: "private",
};

function server(extra = {}) {
  return fakeFetch({
    [`POST ${API}/api/v1/statuses/100/favourite`]: { id: "100" },
    [`POST ${API}/api/v1/statuses/100/unfavourite`]: { id: "100" },
    [`POST ${API}/api/v1/statuses/100/reblog`]: { id: "9" },
    [`POST ${API}/api/v1/statuses/100/unreblog`]: { id: "100" },
    [`POST ${API}/api/v1/accounts/77/follow`]: { id: "77", requested: true },
    [`POST ${API}/api/v1/accounts/77/unfollow`]: { id: "77" },
    [`POST ${API}/api/v1/statuses/100/bookmark`]: { id: "100" },
    [`POST ${API}/api/v1/statuses/100/unbookmark`]: { id: "100" },
    [`POST ${API}/api/v1/statuses`]: { id: "200" },
    [`POST ${API}/api/v2/media`]: { id: "m1" },
    ...extra,
  });
}

describe("act and undo", () => {
  it.each([
    ["like", "favourite", "unfavourite"],
    ["repost", "reblog", "unreblog"],
    ["bookmark", "bookmark", "unbookmark"],
    ["follow", null, "unfollow"],
  ])("%s can be undone", async (action, path, undoPath) => {
    const fetch = server();
    vi.stubGlobal("fetch", fetch);
    const sent = await act(account, action, target);
    expect(sent.undo).toBe(true);
    if (path) expect(fetch.calls[0].url.pathname).toBe(`/api/v1/statuses/100/${path}`);
    else expect(fetch.calls[0].url.pathname).toBe("/api/v1/accounts/77/follow");
    await undo(account, sent);
    expect(fetch.calls[1].url.pathname.endsWith(`/${undoPath}`)).toBe(true);
    expect(fetch.calls[1].method).toBe("POST");
  });

  it("refuses a follow without a verified author, a like on a profile and a reply sent as an action", async () => {
    vi.stubGlobal("fetch", server());
    await expect(act(account, "follow", { ...target, author: null })).rejects.toThrow(
      "no one to follow",
    );
    await expect(act(account, "like", { ...target, isActor: true })).rejects.toThrow("Only Follow");
    await expect(act(account, "reply", target)).rejects.toThrow("isn’t available");
  });

  it("says a rejected action was rejected, with the server's reason", async () => {
    vi.stubGlobal(
      "fetch",
      server({ [`POST ${API}/api/v1/statuses/100/favourite`]: reply(422, { error: "Nope" }) }),
    );
    await expect(act(account, "like", target)).rejects.toMatchObject({
      message: "Your server rejected it.",
      detail: "HTTP 422: Nope",
    });
  });

  it("renews the token once after a 401 and sends again", async () => {
    let first = true;
    const fetch = server({
      [`POST ${API}/api/v1/statuses/100/favourite`]: () => {
        if (!first) return { id: "100" };
        first = false;
        return reply(401, { error: "bad token" });
      },
    });
    vi.stubGlobal("fetch", fetch);
    const renew = vi.fn(async () => {
      account.token = "t2";
    });
    await act(account, "like", target, renew);
    expect(renew).toHaveBeenCalledOnce();
    expect(fetch.calls.map((call) => call.headers.Authorization)).toEqual([
      "Bearer t1",
      "Bearer t2",
    ]);
    account.token = "t1";
  });

  it("gives up when the renewed token is refused too, and when renewing ends the session", async () => {
    vi.stubGlobal(
      "fetch",
      server({ [`POST ${API}/api/v1/statuses/100/favourite`]: () => reply(401, {}) }),
    );
    await expect(act(account, "like", target, async () => {})).rejects.toThrow(
      "Connect the account again.",
    );
    const ended = Object.assign(new Error("Reconnect as @me."), { sessionEnded: true });
    await expect(
      act(account, "like", target, async () => {
        throw ended;
      }),
    ).rejects.toMatchObject({ sessionEnded: true });
  });
});

describe("compose", () => {
  const png = new File(["x"], "cat.png", { type: "image/png" });

  it("addresses a followers-only reply to the author in plain text", async () => {
    const fetch = server();
    vi.stubGlobal("fetch", fetch);
    const sent = await compose(account, { text: "Hi <b>there</b>\n\nSecond", reply: target });
    expect(sent).toEqual({ undo: false, action: "reply" });
    const [call] = fetch.calls;
    expect(call.body).toEqual({
      status: "@dana@social.example Hi <b>there</b>\n\nSecond",
      in_reply_to_id: "100",
      visibility: "private",
    });
    expect(call.headers["Idempotency-Key"]).toMatch(/\S{20,}/);
  });

  it("adds a mention only when the effective reply visibility is restricted", async () => {
    const fetch = server();
    vi.stubGlobal("fetch", fetch);
    const publicPost = { ...target, visibility: "public" };
    for (const visibility of [undefined, "unlisted", "private", "direct"]) {
      await compose(account, { text: "Hi", reply: publicPost, visibility });
    }
    expect(fetch.calls.map((call) => call.body)).toEqual([
      { status: "Hi", in_reply_to_id: "100", visibility: "public" },
      { status: "Hi", in_reply_to_id: "100", visibility: "unlisted" },
      { status: "@dana@social.example Hi", in_reply_to_id: "100", visibility: "private" },
      { status: "@dana@social.example Hi", in_reply_to_id: "100", visibility: "direct" },
    ]);
  });

  it("does not duplicate an explicit mention in a restricted reply", async () => {
    const fetch = server();
    vi.stubGlobal("fetch", fetch);
    const text = "Hi @dana@social.example!";
    await compose(account, { text, reply: target, visibility: "direct" });
    expect(fetch.calls[0].body.status).toBe(text);
  });

  it("does not mention an author it couldn't verify", async () => {
    const fetch = server();
    vi.stubGlobal("fetch", fetch);
    await compose(account, { text: "Hi", reply: { ...target, author: null } });
    expect(fetch.calls[0].body.status).toBe("Hi");
  });

  it("sends a new post with the visibility chosen, public when none", async () => {
    const fetch = server();
    vi.stubGlobal("fetch", fetch);
    await compose(account, { text: "Quiet", visibility: "private" });
    await compose(account, { text: "Loud" });
    expect(fetch.calls.map((call) => call.body.visibility)).toEqual(["private", "public"]);
  });

  it("sends the draft's own idempotency key, so a resend can't post twice", async () => {
    const fetch = server();
    vi.stubGlobal("fetch", fetch);
    await compose(account, { text: "Once", idempotencyKey: "draft-key-1" });
    await compose(account, { text: "Once", idempotencyKey: "draft-key-1" });
    await compose(account, { text: "Another" });
    const keys = fetch.calls.map((call) => call.headers["Idempotency-Key"]);
    expect(keys[0]).toBe("draft-key-1");
    expect(keys[1]).toBe("draft-key-1");
    expect(keys[2]).toMatch(/\S{20,}/);
    expect(keys[2]).not.toBe("draft-key-1");
  });

  it("sends a new post as public text, with the language", async () => {
    const fetch = server();
    vi.stubGlobal("fetch", fetch);
    const sent = await compose(account, { text: "  Hello\r\nthere  ", language: "lv" });
    expect(sent).toEqual({ undo: false, action: "post" });
    expect(fetch.calls[0].body).toEqual({
      status: "Hello\nthere",
      visibility: "public",
      language: "lv",
    });
  });

  it("uploads each image with its description first, then attaches them", async () => {
    const fetch = server();
    vi.stubGlobal("fetch", fetch);
    await compose(account, {
      text: "Look",
      images: [
        { file: png, alt: " A cat " },
        { file: png, alt: "" },
      ],
    });
    expect(fetch.calls.map((call) => call.url.pathname)).toEqual([
      "/api/v2/media",
      "/api/v2/media",
      "/api/v1/statuses",
    ]);
    const upload = fetch.calls[0].body;
    expect(upload).toBeInstanceOf(FormData);
    expect(upload.get("file").name).toBe("cat.png");
    expect(upload.get("description")).toBe("A cat");
    expect(fetch.calls[1].body.has("description")).toBe(false);
    expect(fetch.calls[2].form.getAll("media_ids[]")).toEqual(["m1", "m1"]);
  });

  it("allows an image without text and refuses an empty post", async () => {
    vi.stubGlobal("fetch", server());
    await expect(compose(account, { text: "  " })).rejects.toThrow("Write something first.");
    await expect(
      compose(account, { text: "", images: [{ file: png, alt: "" }] }),
    ).resolves.toBeTruthy();
  });

  it("waits for an image the server is still processing", async () => {
    vi.useFakeTimers();
    let polls = 0;
    const fetch = server({
      [`POST ${API}/api/v2/media`]: reply(202, { id: "m9" }),
      [`GET ${API}/api/v1/media/m9`]: () => reply(polls++ ? 200 : 206, { id: "m9" }),
    });
    vi.stubGlobal("fetch", fetch);
    const done = compose(account, { text: "x", images: [{ file: png, alt: "" }] });
    await vi.advanceTimersByTimeAsync(5000);
    await done;
    vi.useRealTimers();
    expect(polls).toBe(2);
    expect(fetch.calls.at(-1).url.pathname).toBe("/api/v1/statuses");
  });

  it("shows why an image was refused and posts nothing", async () => {
    const fetch = server({
      [`POST ${API}/api/v2/media`]: reply(422, { error: "Validation failed: File is too large" }),
    });
    vi.stubGlobal("fetch", fetch);
    await expect(
      compose(account, { text: "x", images: [{ file: png, alt: "" }] }),
    ).rejects.toMatchObject({ detail: "HTTP 422: Validation failed: File is too large" });
    expect(fetch.calls).toHaveLength(1);
  });

  it("says which image the server refused", async () => {
    let uploads = 0;
    const fetch = server({
      [`POST ${API}/api/v2/media`]: () =>
        ++uploads === 1
          ? { id: "m1" }
          : reply(422, { error: "Validation failed: File is too large" }),
    });
    vi.stubGlobal("fetch", fetch);
    const named = new File(["x"], "dog.png", { type: "image/png" });
    await expect(
      compose(account, {
        text: "x",
        images: [
          { file: png, alt: "" },
          { file: named, alt: "" },
        ],
      }),
    ).rejects.toMatchObject({
      message: "Image 2 (dog.png) wasn’t accepted. Your server rejected it.",
      detail: "HTTP 422: Validation failed: File is too large",
    });
    expect(fetch.calls.map((call) => call.url.pathname)).not.toContain("/api/v1/statuses");
  });

  it("warns that a post may have gone through when the server fails after receiving it", async () => {
    vi.stubGlobal("fetch", server({ [`POST ${API}/api/v1/statuses`]: reply(502, {}) }));
    await expect(compose(account, { text: "Hi" })).rejects.toMatchObject({ ambiguous: true });
  });
});

describe("listOutbox", () => {
  const statuses = (from, count) =>
    Array.from({ length: count }, (_, index) => ({
      id: String(from - index),
      uri: `https://social.example/users/dana/statuses/${from - index}`,
      content: `Post ${from - index}`,
      created_at: "2026-11-17T09:30:00Z",
    }));
  const route = `GET ${API}/api/v1/accounts/77/statuses`;

  it("lists the account's posts as text, and offers the next page when this one is full", async () => {
    const fetch = fakeFetch({ [route]: statuses(100, 20) });
    vi.stubGlobal("fetch", fetch);
    const page = await listOutbox(account, { outbox: "77" });
    expect(page.items).toHaveLength(20);
    expect(page.items[0]).toMatchObject({
      id: "https://social.example/users/dana/statuses/100",
      excerpt: "Post 100",
    });
    expect(page.next).toBe("81");
    expect(fetch.calls[0].url.searchParams.get("exclude_reblogs")).toBe("true");
  });

  it("asks for what is older than the cursor, and ends on a short page", async () => {
    const fetch = fakeFetch({ [route]: statuses(80, 3) });
    vi.stubGlobal("fetch", fetch);
    const page = await listOutbox(account, { outbox: "77" }, undefined, "81");
    expect(fetch.calls[0].url.searchParams.get("max_id")).toBe("81");
    expect(page.next).toBeNull();
  });

  it("reports a server that refuses", async () => {
    vi.stubGlobal("fetch", fakeFetch({ [route]: reply(403, {}) }));
    await expect(listOutbox(account, { outbox: "77" })).rejects.toMatchObject({
      detail: "HTTP 403",
    });
  });
});
