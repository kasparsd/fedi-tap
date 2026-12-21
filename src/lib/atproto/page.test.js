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
function serve({ page = head, type = "text/html" } = {}) {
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
      return Response.json({ value: { bskyPostRef: { uri: post, cid: "bafy" } } });
    }
    return new Response("{}", { status: 404 });
  });
  vi.stubGlobal("fetch", fetcher);
  return fetcher;
}

describe("previewPage", () => {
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

  it("says so when the page is published to atproto but not shared as a post", async () => {
    serve({ page: head.replace(/<meta name="at:alternate".*>\n/u, "") });
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input) =>
        new URL(input).hostname === "blog.example"
          ? new Response(head.replace(/<meta name="at:alternate".*>\n/u, ""), {
              headers: { "Content-Type": "text/html" },
            })
          : new Response("{}", { status: 404 }),
      ),
    );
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

describe("previewPage of a page that can't be read", () => {
  const publication = `at://${did}/site.standard.publication/3kpublication`;

  /** The page is blocked; `example.com` is the publisher's handle, and `documents` what it published. */
  function blocked(documents, url = "https://blog.example.com") {
    const fetcher = vi.fn(async (input) => {
      const at = new URL(input instanceof URL ? input.href : input);
      const param = (name) => at.searchParams.get(name);
      if (at.hostname === "blog.example.com") throw new TypeError("blocked");
      if (at.pathname.endsWith("resolveHandle")) {
        return param("handle") === "example.com"
          ? Response.json({ did })
          : new Response("{}", { status: 400 });
      }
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
      if (at.pathname.endsWith("listRecords")) {
        if (param("collection") === "site.standard.publication") {
          return Response.json({ records: [{ uri: publication, value: { url } }] });
        }
        // Two pages, so that the document wanted is found on the second.
        return Response.json(
          param("cursor") ? { records: documents } : { records: [], cursor: "next" },
        );
      }
      if (at.pathname.endsWith("getProfile")) return Response.json({ did, handle: "example.com" });
      if (at.pathname.endsWith("getPosts")) {
        return Response.json({
          posts: [{ uri: post, cid: "bafy", author: { did, handle: "example.com" }, record: {} }],
        });
      }
      return new Response("{}", { status: 404 });
    });
    vi.stubGlobal("fetch", fetcher);
    return fetcher;
  }

  const published = (value) => [
    { uri: document, value: { site: publication, bskyPostRef: { uri: post }, ...value } },
  ];

  it("finds its document through the publication of a domain above it", async () => {
    blocked(published({ path: "/hello" }));
    expect(await previewPage("https://blog.example.com/hello/?utm_source=x")).toMatchObject({
      id: post,
      link: "https://blog.example.com/hello/?utm_source=x",
    });
  });

  it("reads the path below a publication that isn't at the site's root", async () => {
    blocked(published({ path: "hello" }), "https://blog.example.com/notes/");
    expect((await previewPage("https://blog.example.com/notes/hello")).id).toBe(post);
  });

  it("returns null when no publication names the site, or no document the path", async () => {
    blocked(published({ path: "/hello" }), "https://other.example.com");
    expect(await previewPage("https://blog.example.com/hello")).toBeNull();
    blocked(published({ path: "/other" }));
    expect(await previewPage("https://blog.example.com/hello")).toBeNull();
    blocked(published({ path: "/hello", site: `${publication}other` }));
    expect(await previewPage("https://blog.example.com/hello")).toBeNull();
  });

  it("says so when the document was not shared as a post", async () => {
    blocked(published({ path: "/hello", bskyPostRef: undefined }));
    await expect(previewPage("https://blog.example.com/hello")).rejects.toMatchObject({
      title: "No Bluesky post to act on",
    });
  });
});
