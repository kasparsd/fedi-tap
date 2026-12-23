import { afterEach, describe, expect, it, vi } from "vitest";
import { headTags } from "../head.js";
import { pageRecords, previewPage } from "./page.js";

const did = "did:plc:aaaaaaaaaaaaaaaaaaaaaaaa";
const post = `at://${did}/app.bsky.feed.post/3kpostaaaaaaa`;
const document = `at://${did}/site.standard.document/3kdocumentaaa`;

const head = `<!doctype html><html><head><title>x</title>
<link rel="site.standard.document" href="${document}">
<link rel="site.standard.publication" href="at://${did}/site.standard.publication/3kpublication">
<meta name="at:canonical" content="${document}">
<meta name="at:alternate" content='${post}'>
</head><body>text</body></html>`;

const publicationUri = `at://${did}/site.standard.publication/3kpublication`;

afterEach(() => vi.unstubAllGlobals());

describe("headTags and pageRecords", () => {
  it("reads attributes in either quote", () => {
    expect(headTags(head).filter((tag) => tag.tag === "meta")).toEqual([
      { tag: "meta", name: "at:canonical", content: document },
      { tag: "meta", name: "at:alternate", content: post },
    ]);
  });

  it("finds the Bluesky post and the document a page names", () => {
    expect(pageRecords(headTags(head))).toEqual({
      alternate: post,
      document,
      publication: `at://${did}/site.standard.publication/3kpublication`,
    });
  });

  it("takes a tag's record only when it is of the kind looked for", () => {
    const publication = `at://${did}/site.standard.publication/3kpublication`;
    const leaflet = `<meta name="at:canonical" content="${document}">
<meta name="at:alternate" content="${publication}">`;
    expect(pageRecords(headTags(leaflet))).toMatchObject({ alternate: undefined, document });
    expect(
      pageRecords(headTags(`<meta name="at:canonical" content="${publication}">`)),
    ).toMatchObject({ document: undefined });
  });

  it("ignores addresses that aren't records, and pages that name none", () => {
    const none = { alternate: undefined, document: undefined, publication: undefined };
    expect(
      pageRecords(headTags('<meta name="at:alternate" content="https://x.example/">')),
    ).toEqual(none);
    expect(pageRecords(headTags("<p>no head</p>"))).toEqual(none);
  });
});

/** A fetch that serves the page, the identity directory and the AppView. */
function serve({ page = head, type = "text/html", site = "https://blog.example" } = {}) {
  const fetcher = vi.fn(async (input) => {
    const url = new URL(input instanceof URL ? input.href : input);
    if (url.hostname === "blog.example") {
      return new Response(page, { headers: { "Content-Type": type } });
    }
    if (url.pathname.endsWith("getProfile")) {
      return Response.json({ did, handle: "alice.test", displayName: "Alice" });
    }
    if (url.pathname.endsWith("getPosts")) {
      return Response.json({
        posts: [
          {
            uri: post,
            cid: "bafy",
            author: { did, handle: "alice.test" },
            record: { text: "Hello" },
          },
        ],
      });
    }
    if (url.pathname === `/${did}`) {
      return Response.json({
        service: [
          {
            id: "#atproto_pds",
            type: "AtprotoPersonalDataServer",
            serviceEndpoint: "https://pds.example",
          },
        ],
      });
    }
    if (url.hostname === "pds.example") {
      return Response.json({
        value:
          url.searchParams.get("collection") === "site.standard.publication"
            ? { url: site }
            : { site: publicationUri, path: "/hello/", bskyPostRef: { uri: post, cid: "bafy" } },
      });
    }
    return new Response("{}", { status: 404 });
  });
  vi.stubGlobal("fetch", fetcher);
  return fetcher;
}

describe("previewPage", () => {
  it("reads a did:web record", () => {
    const web = "at://did:web:blog.example/site.standard.document/3k";
    expect(
      pageRecords(headTags(`<link rel="site.standard.document" href="${web}">`)).document,
    ).toBe(web);
  });

  it("says so when only the site's publication could be confirmed", async () => {
    serve({ page: head.replace(/<meta name="at:alternate".*>\n/u, "") });
    expect(await previewPage("https://blog.example/another/")).toMatchObject({
      id: did,
      notice: expect.stringContaining("couldn’t be confirmed"),
    });
  });

  it("opens the Bluesky post a page names, keeping the page as its link", async () => {
    serve();
    const target = await previewPage("https://blog.example/hello/");
    expect(target).toMatchObject({ id: post, cid: "bafy", link: "https://blog.example/hello/" });
  });

  it("follows a document to its Bluesky post when the page names no post", async () => {
    const fetcher = serve({ page: head.replace(/<meta name="at:alternate".*>\n/u, "") });
    const target = await previewPage("https://blog.example/hello/");
    expect(target.id).toBe(post);
    expect(fetcher.mock.calls.map(([url]) => new URL(url).hostname)).toContain("pds.example");
  });

  it("follows the document when `at:alternate` names the publication", async () => {
    serve({ page: head.replace(post, `at://${did}/site.standard.publication/3kpublication`) });
    const target = await previewPage("https://blog.example/hello/");
    expect(target.id).toBe(post);
  });

  /** A page that names only a document, whose record names no Bluesky post. */
  function unshared(profile) {
    const page = head.replace(/<meta name="at:alternate".*>\n/u, "");
    const records = (url) =>
      url.searchParams.get("collection") === "site.standard.publication"
        ? { url: "https://blog.example" }
        : { site: publicationUri, path: "/hello" };
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input) => {
        const url = new URL(input);
        if (url.hostname === "blog.example") {
          return new Response(page, { headers: { "Content-Type": "text/html" } });
        }
        if (url.pathname.endsWith("getProfile") && profile) return Response.json(profile);
        if (url.pathname === `/${did}`) {
          return Response.json({
            service: [
              {
                id: "#atproto_pds",
                type: "AtprotoPersonalDataServer",
                serviceEndpoint: "https://pds.example",
              },
            ],
          });
        }
        if (url.hostname === "pds.example") return Response.json({ value: records(url) });
        return new Response("{}", { status: 404 });
      }),
    );
  }

  it("opens the author, with a notice, when the document has no Bluesky post", async () => {
    unshared({ did, handle: "alice.test" });
    expect(await previewPage("https://blog.example/hello/")).toMatchObject({
      id: did,
      isActor: true,
      link: "https://blog.example/hello/",
      notice: expect.stringContaining("No Bluesky post was found"),
    });
  });

  it("says so when that author has no Bluesky profile either", async () => {
    unshared(null);
    await expect(previewPage("https://blog.example/hello/")).rejects.toMatchObject({
      title: "No Bluesky post to act on",
    });
  });

  it("opens the account that publishes a front page that names only its publication", async () => {
    serve({
      page: `<head><link rel="site.standard.publication" href="at://${did}/site.standard.publication/3kpublication"></head>`,
    });
    expect(await previewPage("https://blog.example/")).toMatchObject({
      id: did,
      isActor: true,
      link: "https://blog.example/",
    });
  });

  it("ignores records published somewhere else, so a page can't borrow them", async () => {
    serve({ site: "https://other.example" });
    expect(await previewPage("https://blog.example/hello/")).toBeNull();
  });

  it("returns null for a page that names nothing, isn't HTML, or can't be read", async () => {
    serve({ page: "<html><head></head></html>" });
    expect(await previewPage("https://blog.example/")).toBeNull();
    serve({ type: "application/json" });
    expect(await previewPage("https://blog.example/")).toBeNull();
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("blocked")));
    expect(await previewPage("https://blog.example/")).toBeNull();
    expect(await previewPage("http://blog.example/")).toBeNull();
  });
});

describe("previewPage of a page the browser may not read", () => {
  const publication = `at://${did}/site.standard.publication/3kpublication`;
  const address = "https://blocked.example/hello/?utm_source=x&ref_src=y";

  function blocked(card, url = "https://blocked.example") {
    const fetcher = vi.fn(async (input) => {
      const at = new URL(input instanceof URL ? input.href : input);
      if (at.hostname === "blocked.example") throw new TypeError("blocked");
      if (at.hostname === "cardyb.bsky.app") return Response.json(card);
      if (at.pathname === `/${did}`) {
        return Response.json({
          service: [
            {
              id: "#atproto_pds",
              type: "AtprotoPersonalDataServer",
              serviceEndpoint: "https://pds.example",
            },
          ],
        });
      }
      if (at.hostname === "pds.example") {
        const value =
          at.searchParams.get("collection") === "site.standard.publication"
            ? { url }
            : { site: publication, path: "/hello", bskyPostRef: { uri: post } };
        return Response.json({ value });
      }
      if (at.pathname.endsWith("getProfile")) return Response.json({ did, handle: "alice.test" });
      return Response.json({
        posts: [{ uri: post, cid: "bafy", author: { did, handle: "alice.test" }, record: {} }],
      });
    });
    vi.stubGlobal("fetch", fetcher);
    return fetcher;
  }

  it("opens the post of the document the card service names", async () => {
    const fetcher = blocked({ associated_refs: [{ uri: document }, { uri: publication }] });
    expect(await previewPage(address)).toMatchObject({ id: post, link: address });
    const asked = fetcher.mock.calls.map(([url]) => new URL(url));
    expect(asked.find((url) => url.hostname === "cardyb.bsky.app").searchParams.get("url")).toBe(
      address,
    );
  });

  it("takes a post in the head only from the author of a confirmed record", async () => {
    blocked({ at_tags: [{ name: "at:alternate", uri: post }] });
    expect(await previewPage(address)).toBeNull();
    blocked({
      at_tags: [{ name: "at:alternate", uri: post }],
      associated_refs: [{ uri: publication }],
    });
    expect(await previewPage("https://blocked.example/")).toMatchObject({ id: post });
  });

  it("ignores a document published somewhere else", async () => {
    blocked({ associated_refs: [{ uri: document }] }, "https://other.example");
    expect(await previewPage(address)).toBeNull();
  });

  it("returns null when the card service finds nothing", async () => {
    blocked({ error: "Unable to generate link card" });
    expect(await previewPage(address)).toBeNull();
  });

  it("doesn't ask about a page that could be read", async () => {
    const fetcher = serve({ page: "<head></head>" });
    await previewPage("https://blog.example/");
    expect(fetcher.mock.calls).toHaveLength(1);
  });
});
