import { afterEach, describe, expect, it, vi } from "vitest";
import { postText, previewAtLink } from "./read.js";

const did = "did:plc:z72i7hdynmk6r22z27h6tvur";
const rkey = "3l6oveex3ii2l";
const uri = `at://${did}/app.bsky.feed.post/${rkey}`;
const author = { did, handle: "bsky.app", displayName: "Bluesky" };

/** Answers the two queries by method name; a missing one is a 404. */
function serve(answers) {
  const fetcher = vi.fn(async (url) => {
    const name = new URL(url).pathname.split("/").pop();
    const answer = answers[name];
    return answer === undefined
      ? new Response("{}", { status: 404 })
      : new Response(JSON.stringify(answer), { status: 200 });
  });
  vi.stubGlobal("fetch", fetcher);
  return fetcher;
}

afterEach(() => vi.unstubAllGlobals());

describe("previewAtLink", () => {
  it("describes a profile", async () => {
    serve({ "app.bsky.actor.getProfile": { ...author, description: "official\n\naccount" } });
    expect(await previewAtLink("https://bsky.app/profile/bsky.app")).toMatchObject({
      id: did,
      link: "https://bsky.app/profile/bsky.app",
      isActor: true,
      handle: "@bsky.app",
      mention: "@bsky.app",
      name: "Bluesky",
      excerpt: "official\naccount",
    });
  });

  it("describes a post, found by its DID so the handle can change", async () => {
    const fetcher = serve({
      "app.bsky.actor.getProfile": author,
      "app.bsky.feed.getPosts": {
        posts: [
          {
            uri,
            cid: "bafy",
            author,
            record: { text: "Hello", createdAt: "2026-11-17T10:00:00Z" },
          },
        ],
      },
    });
    const target = await previewAtLink(`https://bsky.app/profile/bsky.app/post/${rkey}`);
    expect(target).toMatchObject({
      id: uri,
      link: `https://bsky.app/profile/bsky.app/post/${rkey}`,
      author: did,
      isActor: false,
      handle: "@bsky.app",
      excerpt: "Hello",
      date: "Nov 17, 2026",
      cid: "bafy",
    });
    expect(new URL(fetcher.mock.calls[1][0]).searchParams.get("uris")).toBe(uri);
  });

  it("carries the start of the thread a post belongs to, and nothing for a malformed one", async () => {
    const root = { uri: `at://${did}/app.bsky.feed.post/3root`, cid: "bafyroot" };
    const answer = (reply) =>
      serve({
        "app.bsky.actor.getProfile": author,
        "app.bsky.feed.getPosts": {
          posts: [{ uri, cid: "bafy", author, record: { text: "Hi", reply } }],
        },
      });
    const link = `https://bsky.app/profile/bsky.app/post/${rkey}`;
    answer({ root, parent: root });
    expect((await previewAtLink(link)).root).toEqual(root);
    answer({ root: { uri: "https://elsewhere.example/", cid: "x" } });
    expect((await previewAtLink(link)).root).toBeNull();
    answer(undefined);
    expect((await previewAtLink(link)).root).toBeNull();
  });

  it("falls back to the DID when the handle no longer points at the account", async () => {
    serve({ "app.bsky.actor.getProfile": { did, handle: "handle.invalid" } });
    expect(await previewAtLink(`https://bsky.app/profile/${did}`)).toMatchObject({
      handle: did,
      mention: "",
      link: `https://bsky.app/profile/${did}`,
    });
  });

  it("refuses a post by someone else, a missing post and a link that isn't Bluesky", async () => {
    serve({
      "app.bsky.actor.getProfile": author,
      "app.bsky.feed.getPosts": {
        posts: [
          { uri, cid: "bafy", author: { ...author, did: "did:plc:aaaaaaaaaaaaaaaaaaaaaaaa" } },
        ],
      },
    });
    await expect(
      previewAtLink(`https://bsky.app/profile/bsky.app/post/${rkey}`),
    ).rejects.toMatchObject({ title: "This link doesn’t match" });
    serve({ "app.bsky.actor.getProfile": author, "app.bsky.feed.getPosts": { posts: [] } });
    await expect(
      previewAtLink(`https://bsky.app/profile/bsky.app/post/${rkey}`),
    ).rejects.toMatchObject({ title: "Couldn’t find this post" });
    serve({});
    await expect(previewAtLink("https://bsky.app/profile/nobody.example")).rejects.toMatchObject({
      title: "Couldn’t find this link",
    });
    await expect(previewAtLink("https://example.com/")).rejects.toMatchObject({
      title: "Not a Bluesky link",
    });
  });
});

describe("postText", () => {
  it("falls back to the title of the shared link", () => {
    const embed = { external: { title: "A headline" } };
    expect(postText({ text: "", embed }, 600)).toBe("A headline");
    expect(postText({ text: "Words", embed }, 600)).toBe("Words");
    expect(postText(undefined, 600)).toBe("");
  });
});
