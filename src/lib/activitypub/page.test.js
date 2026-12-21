import { afterEach, describe, expect, it, vi } from "vitest";
import { alternateOf, previewLinked } from "./page.js";

// Reading HTML needs a browser's parser, which these tests don't have.
vi.mock("../text.js", async (original) => ({
  ...(await original()),
  plainText: (html) => String(html ?? "").replace(/<[^>]*>/g, ""),
}));

const page = "https://blog.example/post/";
const note = {
  id: "https://social.example/notes/1",
  type: "Note",
  content: "Hi",
  attributedTo: "https://social.example/users/dana",
};
const dana = { id: "https://social.example/users/dana", type: "Person", name: "Dana" };

/** A web page that answers every request with HTML, as a site with no ActivityPub does. */
function serve(html) {
  const fetcher = vi.fn(async (input) => {
    const url = new URL(input instanceof URL ? input.href : input);
    if (url.href === page) return new Response(html, { headers: { "Content-Type": "text/html" } });
    if (url.href === note.id) return Response.json(note);
    if (url.href === dana.id) return Response.json(dana);
    return new Response("{}", { status: 404 });
  });
  vi.stubGlobal("fetch", fetcher);
  return fetcher;
}

afterEach(() => vi.unstubAllGlobals());

describe("alternateOf", () => {
  it("reads the ActivityPub object a page names, relative to the page", async () => {
    serve('<head><link rel="alternate" type="application/activity+json" href="/ap/post/1"></head>');
    expect(await alternateOf(page)).toBe("https://blog.example/ap/post/1");
  });

  it("ignores other alternates, and pages that name none", async () => {
    serve('<head><link rel="alternate" type="application/rss+xml" href="/feed"></head>');
    expect(await alternateOf(page)).toBeNull();
    serve("<head></head>");
    expect(await alternateOf(page)).toBeNull();
  });
});

describe("previewLinked", () => {
  it("opens the object a web page names when the page itself is not ActivityPub", async () => {
    serve(`<head><link rel="alternate" type="application/activity+json" href="${note.id}"></head>`);
    expect(await previewLinked(page)).toMatchObject({ id: note.id });
  });

  it("reports the page's own failure when it names nothing, or names what can't be opened", async () => {
    serve("<head></head>");
    await expect(previewLinked(page)).rejects.toMatchObject({
      title: "Not a Fediverse post or profile",
    });
    serve(
      '<head><link rel="alternate" type="application/activity+json" href="https://social.example/gone"></head>',
    );
    await expect(previewLinked(page)).rejects.toMatchObject({
      title: "Not a Fediverse post or profile",
    });
  });
});
