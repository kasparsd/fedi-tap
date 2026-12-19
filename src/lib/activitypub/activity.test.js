import { afterEach, describe, expect, it, vi } from "vitest";
import { AS_PROFILE, MAX_RESPONSE, PUBLIC } from "../constants.js";
import {
  audienceOf,
  listOutbox,
  makeActivity,
  makeNote,
  mentionOf,
  pageLink,
  previewTarget,
  replyHtml,
  sendActivity,
  undoActivity,
} from "./activity.js";

// Reading HTML needs a browser's parser, which these tests don't have.
vi.mock("../text.js", async (original) => ({
  ...(await original()),
  plainText: (html) => String(html ?? "").replace(/<[^>]*>/g, ""),
}));

const author = "https://social.example/users/dana";
const post = {
  id: "https://social.example/notes/1",
  author,
  isActor: false,
  mention: "@dana@social.example",
  visibility: "public",
};
const account = { followers: "https://home.example/users/me/followers" };

describe("replyHtml", () => {
  it("escapes markup and turns newlines into breaks and paragraphs", () => {
    expect(replyHtml("a <b>&\nc\n\nd")).toBe("<p>a &lt;b&gt;&amp;<br>c</p><p>d</p>");
  });

  it("drops empty input", () => {
    expect(replyHtml(" \n\n ")).toBe("");
  });
});

describe("mentionOf", () => {
  it("keeps a handle that already starts with @", () => {
    expect(mentionOf("@dana@social.example", author)).toBe("@dana@social.example");
  });

  it("builds one from the author's address", () => {
    expect(mentionOf("social.example", "https://social.example/@dana")).toBe(
      "@dana@social.example",
    );
  });
});

describe("makeActivity", () => {
  it("likes a post, addressed to its author", () => {
    expect(makeActivity("like", post, account)).toEqual({
      "@context": AS_PROFILE,
      type: "Like",
      object: post.id,
      to: [author],
      cc: [PUBLIC],
    });
  });

  it("reposts to the public and the followers", () => {
    const activity = makeActivity("repost", post, account);
    expect(activity.type).toBe("Announce");
    expect(activity.to).toEqual([PUBLIC]);
    expect(activity.cc).toEqual([account.followers]);
  });

  it("replies publicly and tags the author without changing the words", () => {
    const activity = makeNote({ text: "Hello", reply: post, language: "en" }, account);
    expect(activity).toMatchObject({ type: "Create", to: [PUBLIC], cc: [author] });
    expect(activity.object.inReplyTo).toBe(post.id);
    expect(activity.object.content).toBe("<p>Hello</p>");
    expect(activity.object.contentMap).toEqual({ en: "<p>Hello</p>" });
    expect(activity.object.tag).toEqual([
      { type: "Mention", href: author, name: "@dana@social.example" },
    ]);
  });

  it("keeps a reply no more visible than the post it answers", () => {
    const reply = (visibility) =>
      makeNote({ text: "Hi", reply: { ...post, visibility } }, account).object;
    expect(reply("public")).toMatchObject({ to: [PUBLIC], cc: [author] });
    expect(reply("unlisted")).toMatchObject({ to: [account.followers], cc: [PUBLIC, author] });
    expect(reply("private")).toMatchObject({ to: [account.followers], cc: [author] });
    expect(reply("direct")).toMatchObject({ to: [author], cc: [] });
    for (const unknown of [null, undefined]) {
      expect(() =>
        makeNote({ text: "Hi", reply: { ...post, visibility: unknown } }, account),
      ).toThrow();
    }
    expect(() =>
      makeNote({ text: "Hi", reply: { ...post, visibility: "direct", author: null } }, account),
    ).toThrow();
    expect(() => makeNote({ text: "Hi", reply: { ...post, visibility: "private" } }, {})).toThrow();
  });

  it("posts anew to the public, with the followers on cc and the language as contentMap", () => {
    const activity = makeNote({ text: "Look", language: "lv" }, account);
    expect(activity).toMatchObject({ type: "Create", to: [PUBLIC], cc: [account.followers] });
    expect(activity.object).toMatchObject({
      type: "Note",
      content: "<p>Look</p>",
      contentMap: { lv: "<p>Look</p>" },
      to: [PUBLIC],
    });
    expect(activity.object.inReplyTo).toBeUndefined();
    expect(activity.object.tag).toBeUndefined();
  });

  it("only addresses a profile post to the actor if the draft mentions them", () => {
    const profile = { ...post, id: author, isActor: true };
    const note = (text) => makeNote({ text, profile }, account);
    const tagged = note(`${profile.mention} Hello`);
    expect(tagged.cc).toEqual([account.followers, author]);
    expect(tagged.object).toMatchObject({
      content: `<p>${profile.mention} Hello</p>`,
      cc: tagged.cc,
      tag: [{ type: "Mention", href: author, name: profile.mention }],
    });
    expect(tagged.object.inReplyTo).toBeUndefined();
    const untagged = note("Hello");
    expect(untagged.cc).toEqual([account.followers]);
    expect(untagged.object.tag).toBeUndefined();
  });

  it("replies as narrowly as it is told, never wider than the post", () => {
    const reply = (visibility) =>
      makeNote({ text: "Hi", reply: { ...post, visibility: "public" }, visibility }, account)
        .object;
    expect(reply("private")).toMatchObject({ to: [account.followers], cc: [author] });
    expect(reply(undefined)).toMatchObject({ to: [PUBLIC], cc: [author] });
  });

  it("addresses a new post by who may see it, and refuses what it can't address", () => {
    const note = (visibility, who = account) => makeNote({ text: "Hi", visibility }, who).object;
    expect(note("public")).toMatchObject({ to: [PUBLIC], cc: [account.followers] });
    expect(note("unlisted")).toMatchObject({ to: [account.followers], cc: [PUBLIC] });
    expect(note("private")).toMatchObject({ to: [account.followers], cc: [] });
    expect(() => note("direct")).toThrow("can’t address");
    expect(() => note("private", {})).toThrow("can’t address");
    expect(() => note("unlisted", {})).toThrow("can’t address");
  });

  it("sets no language and no tags when there are none", () => {
    const { object } = makeNote({ text: "Hi" }, account);
    expect(object.contentMap).toBeUndefined();
    expect(object.tag).toBeUndefined();
  });

  it("refuses an empty reply, a follow without a verified author and a like on a profile", () => {
    expect(() => makeNote({ text: " ", reply: post }, account)).toThrow("Write something first.");
    expect(() => makeActivity("follow", { ...post, author: null }, account)).toThrow();
    expect(() => makeActivity("like", { ...post, isActor: true }, account)).toThrow();
  });

  it("follows the verified author", () => {
    expect(makeActivity("follow", post, account)).toMatchObject({ type: "Follow", object: author });
  });
});

describe("audienceOf", () => {
  const followers = "https://social.example/users/dana/followers";
  it("reads the audience from to and cc", () => {
    expect(audienceOf({ to: [PUBLIC], cc: [followers] }, followers)).toBe("public");
    expect(audienceOf({ to: "as:Public" }, followers)).toBe("public");
    expect(audienceOf({ to: [followers], cc: [PUBLIC] }, followers)).toBe("unlisted");
    expect(audienceOf({ to: [followers] }, followers)).toBe("private");
    expect(audienceOf({ to: [author], cc: [] }, followers)).toBe("direct");
    expect(audienceOf({ to: [followers] }, undefined)).toBe("direct");
  });

  it("is unknown when the post names no recipients", () => {
    expect(audienceOf({}, followers)).toBeNull();
    expect(audienceOf({ to: [], cc: [] }, followers)).toBeNull();
  });
});

describe("sendActivity", () => {
  const sender = {
    actor: "https://home.example/users/me",
    outbox: "https://home.example/users/me/outbox",
    token: "test-token",
  };
  const id = "https://home.example/activities/1";

  function serve(body, headers) {
    const fetch = vi.fn(async () => new Response(body, { status: 201, headers }));
    vi.stubGlobal("fetch", fetch);
    return fetch;
  }
  const like = () => sendActivity(sender, "like", post);

  afterEach(() => vi.unstubAllGlobals());

  it("names the account as the actor, of the activity and of its undo", async () => {
    const fetch = serve("", { Location: id });
    const sent = await like();
    await undoActivity(sender, sent);
    const bodies = fetch.mock.calls.map(([, options]) => JSON.parse(options.body));
    expect(bodies.map(({ type, actor }) => [type, actor])).toEqual([
      ["Like", sender.actor],
      ["Undo", sender.actor],
    ]);
    expect(bodies[1].object).toBe(id);
  });

  it("takes the ID from Location", async () => {
    serve("", { Location: id });
    expect(await like()).toMatchObject({ id, undo: true });
  });

  it("takes the ID from the stored activity when Location can't be read", async () => {
    serve(JSON.stringify({ id, type: "Like" }));
    expect(await like()).toMatchObject({ id, undo: true });
  });

  it.each([
    ["nothing", ""],
    ["a page", "<p>Created</p>"],
    ["another type", JSON.stringify({ id, type: "Note" })],
    ["an ID on another site", JSON.stringify({ id: "https://other.example/1", type: "Like" })],
    ["too much", JSON.stringify({ id, type: "Like", content: "x".repeat(MAX_RESPONSE) })],
  ])("still succeeds, without undo, when the answer is %s", async (_, body) => {
    serve(body);
    expect(await like()).toMatchObject({ id: null, undo: false });
  });
});

describe("previewTarget", () => {
  const note = {
    id: "https://manton.example/2026/12/15/post.html",
    type: "Note",
    url: "https://www.manton.example/2026/12/15/post.html",
    published: "2026-12-15T16:40:00+00:00",
    attributedTo: "https://manton.example/activitypub/manton",
    content: "<p>Here’s how I think about it.</p>",
    to: [PUBLIC],
  };
  const person = {
    id: "https://manton.example/activitypub/manton",
    type: "Person",
    preferredUsername: "manton",
    name: "Manton Reece",
  };
  const answer = (body) => new Response(JSON.stringify(body), { status: 200 });

  afterEach(() => vi.unstubAllGlobals());

  it("describes a post that a site names by another host than the one shared", async () => {
    const fetch = vi.fn(async (url) => answer(String(url).endsWith("manton") ? person : note));
    vi.stubGlobal("fetch", fetch);
    const target = await previewTarget("https://www.manton.example/2026/12/15/post.html");
    expect(target).toMatchObject({
      id: note.id,
      link: note.url,
      author: person.id,
      name: "Manton Reece",
      excerpt: "Here’s how I think about it.",
      visibility: "public",
    });
    expect(fetch.mock.calls[0][1]).toMatchObject({ credentials: "omit" });
    // A simple request: anything else makes the browser preflight, which many servers answer with a 404.
    expect(fetch.mock.calls[0][1].headers.Accept).toMatch(/^[\w/+.-]+$/);
  });

  it("refuses an object that does not name the address that was opened", async () => {
    vi.stubGlobal("fetch", async () => answer({ ...note, url: "https://elsewhere.example/x" }));
    await expect(
      previewTarget("https://www.manton.example/2026/12/15/post.html"),
    ).rejects.toThrow();
  });
});

describe("pageLink", () => {
  const id = new URL("https://a.example/notes/1");
  const requested = new URL("https://www.a.example/post");

  it("takes a url on the object's server or the opened one, in any of its forms", () => {
    expect(pageLink({ url: "https://www.a.example/post" }, id, requested)).toBe(
      "https://www.a.example/post",
    );
    expect(pageLink({ url: [{ href: "https://a.example/@x/1" }] }, id, requested)).toBe(
      "https://a.example/@x/1",
    );
  });

  it("ignores a url on another site, or none", () => {
    expect(pageLink({ url: "https://evil.example/" }, id, requested)).toBeUndefined();
    expect(pageLink({}, id, requested)).toBeUndefined();
  });
});

describe("listOutbox", () => {
  const home = { proxy: "https://home.example/proxy", token: "t" };
  const target = {
    author: "https://a.example/users/dana",
    outbox: "https://a.example/users/dana/outbox",
  };
  const note = (n) => ({
    id: `https://a.example/notes/${n}`,
    type: "Note",
    content: `Post ${n}`,
    published: "2026-11-17T09:30:00Z",
  });
  const create = (n) => ({ type: "Create", object: note(n) });
  const serve = (documents) =>
    vi.fn(async (_proxy, init) => {
      const id = new URLSearchParams(init.body).get("id");
      return documents[id]
        ? new Response(JSON.stringify(documents[id]), { status: 200 })
        : new Response("{}", { status: 404 });
    });

  afterEach(() => vi.unstubAllGlobals());

  it("follows the collection to its first page and lists the posts as text", async () => {
    const fetch = serve({
      [target.outbox]: { type: "OrderedCollection", first: `${target.outbox}?page=1` },
      [`${target.outbox}?page=1`]: {
        orderedItems: [
          create(1),
          { type: "Announce", object: "https://b.example/notes/9" },
          create(2),
        ],
        next: `${target.outbox}?page=2`,
      },
    });
    vi.stubGlobal("fetch", fetch);
    const page = await listOutbox(home, target);
    expect(page.items.map((item) => item.excerpt)).toEqual(["Post 1", "Post 2"]);
    expect(page.next).toBe(`${target.outbox}?page=2`);
  });

  it("reads items held by the collection itself", async () => {
    vi.stubGlobal("fetch", serve({ [target.outbox]: { orderedItems: [create(3)] } }));
    expect((await listOutbox(home, target)).items).toHaveLength(1);
  });

  it("will not follow a next page on another site", async () => {
    vi.stubGlobal(
      "fetch",
      serve({ [target.outbox]: { orderedItems: [create(1)], next: "https://evil.example/page" } }),
    );
    expect((await listOutbox(home, target)).next).toBeNull();
    await expect(
      listOutbox(home, target, undefined, "https://evil.example/page"),
    ).rejects.toThrow();
  });

  it("reports an outbox the server can't read", async () => {
    vi.stubGlobal("fetch", serve({}));
    await expect(listOutbox(home, target)).rejects.toMatchObject({ detail: "HTTP 404" });
  });
});
