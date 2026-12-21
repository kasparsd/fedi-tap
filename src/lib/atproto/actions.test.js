import { beforeEach, describe, expect, it, vi } from "vitest";
import { Problem } from "../problem.js";
import { compose, listOutbox } from "./actions.js";

const sent = [];
let answer;
vi.mock("./session.js", () => ({ xrpc: (...call) => answer(...call) }));
vi.mock("../resize.js", () => ({
  canResize: (file) => file.type !== "image/gif",
  resizeImage: async (file) => new File(["redrawn"], file.name, { type: file.type }),
}));
vi.mock("./read.js", async (importOriginal) => ({
  ...(await importOriginal()),
  previewAtLink: vi.fn(),
  profileOf: async (handle) => {
    if (handle === "bob.test") return { did: "did:plc:bob" };
    throw new Error("not found");
  },
}));

const account = { did: "did:plc:me" };
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

beforeEach(() => {
  sent.length = 0;
  answer = async (_account, _renew, path, init) => {
    sent.push({ path, init });
    if (path.endsWith("uploadBlob")) return json({ blob: { $type: "blob", size: 3 } });
    return json({ uri: "at://did:plc:me/app.bsky.feed.post/3kabc", cid: "cid" });
  };
});

const record = () => JSON.parse(sent.find((call) => call.path.endsWith("createRecord")).init.body);

describe("compose", () => {
  it("creates a post with its facets and language", async () => {
    const result = await compose(
      account,
      { text: " Hi @bob.test https://example.com ", language: "lv" },
      vi.fn(),
    );
    expect(result).toEqual({ undo: false, action: "post" });
    const body = record();
    expect(body).toMatchObject({
      repo: "did:plc:me",
      collection: "app.bsky.feed.post",
      record: {
        $type: "app.bsky.feed.post",
        text: "Hi @bob.test https://example.com",
        langs: ["lv"],
      },
    });
    expect(body.record.facets.map((facet) => facet.features[0].$type)).toEqual([
      "app.bsky.richtext.facet#mention",
      "app.bsky.richtext.facet#link",
    ]);
    expect(body.record.reply).toBeUndefined();
  });

  it("answers a post with its own thread's root, or the post itself when it starts one", async () => {
    await compose(
      account,
      {
        text: "Yes",
        reply: {
          id: "at://x/app.bsky.feed.post/2",
          cid: "c2",
          root: { uri: "at://x/app.bsky.feed.post/1", cid: "c1" },
        },
      },
      vi.fn(),
    );
    expect(record().record.reply).toEqual({
      root: { uri: "at://x/app.bsky.feed.post/1", cid: "c1" },
      parent: { uri: "at://x/app.bsky.feed.post/2", cid: "c2" },
    });
    sent.length = 0;
    const result = await compose(
      account,
      { text: "Yes", reply: { id: "at://x/app.bsky.feed.post/1", cid: "c1" } },
      vi.fn(),
    );
    expect(result.action).toBe("reply");
    expect(record().record.reply.root).toEqual(record().record.reply.parent);
  });

  it("uploads images first and embeds them with their descriptions", async () => {
    const file = new File([new Uint8Array(3)], "a.png", { type: "image/png" });
    await compose(account, { text: "", images: [{ file, alt: " A cat " }] }, vi.fn());
    expect(sent.map((call) => call.path)).toEqual([
      "com.atproto.repo.uploadBlob",
      "com.atproto.repo.createRecord",
    ]);
    expect(sent[0].init.headers["Content-Type"]).toBe("image/png");
    expect(record().record.embed).toEqual({
      $type: "app.bsky.embed.images",
      images: [{ alt: "A cat", image: { $type: "blob", size: 3 } }],
    });
  });

  it("refuses an empty post, a post that is too long, and a reply with nothing to answer", async () => {
    await expect(compose(account, { text: "  " }, vi.fn())).rejects.toThrow("Write something");
    await expect(compose(account, { text: "a".repeat(301) }, vi.fn())).rejects.toBeInstanceOf(
      Problem,
    );
    await expect(
      compose(account, { text: "x", reply: { id: "at://x/app.bsky.feed.post/1" } }, vi.fn()),
    ).rejects.toThrow("no post to reply to");
    expect(sent).toEqual([]);
  });

  it("says a post may have gone through when the answer was lost", async () => {
    answer = async () => {
      throw new TypeError("Failed to fetch");
    };
    await expect(compose(account, { text: "Hi" }, vi.fn())).rejects.toMatchObject({
      ambiguous: true,
    });
    answer = async () => json({ error: "Boom" }, 502);
    await expect(compose(account, { text: "Hi" }, vi.fn())).rejects.toMatchObject({
      ambiguous: true,
    });
  });

  it("reports a refusal as such", async () => {
    answer = async () => json({ error: "InvalidRequest" }, 400);
    const failure = await compose(account, { text: "Hi" }, vi.fn()).catch((error) => error);
    expect(failure.ambiguous).toBeFalsy();
    expect(failure.detail).toContain("HTTP 400: InvalidRequest");
  });
});

describe("listOutbox", () => {
  it("lists the author's own posts, not what they reposted", async () => {
    const post = (rkey, text) => ({
      uri: `at://did:plc:me/app.bsky.feed.post/${rkey}`,
      author: { did: "did:plc:me" },
      record: { text },
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({
          feed: [
            { post: post("a", "Mine") },
            { post: post("b", "Theirs"), reason: { $type: "repost" } },
          ],
        }),
      ),
    );
    const { items } = await listOutbox(account, { outbox: "did:plc:me" });
    expect(items.map((item) => item.excerpt)).toEqual(["Mine"]);
    expect(items[0].id).toBe("https://bsky.app/profile/did:plc:me/post/a");
  });
});

describe("compose with images", () => {
  const sentBytes = async (type) => {
    await compose(account, { images: [{ file: new File(["with GPS"], "a", { type }) }] }, vi.fn());
    return sent.find((call) => call.path.endsWith("uploadBlob")).init.body.text();
  };

  it("redraws a photo before sending it, which drops its metadata", async () => {
    expect(await sentBytes("image/jpeg")).toBe("redrawn");
  });

  it("sends a GIF as it is, so it keeps moving", async () => {
    expect(await sentBytes("image/gif")).toBe("with GPS");
  });
});
