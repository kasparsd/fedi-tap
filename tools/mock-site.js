// The websites of the mock server (tools/mock-server.js): ordinary web pages that say, in their `<head>`,
// what they are on the Fediverse and on atproto. A shared link is often one of these rather than a post
// itself, and what is behind it depends on the page, so each variant is a page a real site could be:
//
//   /site/post-fedi/            an article that names its ActivityPub object (WordPress ActivityPub plugin)
//   /site/post-atproto/         an article that names its Bluesky post and long-form document (ATmosphere plugin)
//   /site/post-both/            an article that names both: the account decides which network it acts on
//   /site/post-document-only/   a document with no `at:alternate`: its Bluesky post is in the record
//   /site/post-unshared/        a document that was never shared as a Bluesky post: nothing to act on
//   /site/post-negotiated/      no tags, but answers ActivityPub when asked for it (content negotiation)
//   /site/post-plain/           no tags at all: an ordinary page
//   /site/post-nocors/          names both, but doesn't allow other pages to read it
//   /site/post-blocked/         no tags or CORS: from another origin, found by the card service
//   /site/home-both/            a blog's front page: its ActivityPub actor and its atproto publication
//   /site/author-fedi/          an author page: the ActivityPub actor of its author
//
// Nothing here is used in production.

import {
  ALICE,
  DOCUMENT_KEY,
  DOCUMENT_ONLY_KEY,
  POST_KEY,
  PUBLICATION_KEY,
  UNSHARED_DOCUMENT_KEY,
} from "./mock-atproto.js";

const HTML = "text/html; charset=utf-8";

/** The head tags a site adds, by what they name. */
function tags(origin) {
  const document = `at://${ALICE}/site.standard.document/${DOCUMENT_KEY}`;
  const publication = `at://${ALICE}/site.standard.publication/${PUBLICATION_KEY}`;
  const documentOnly = `at://${ALICE}/site.standard.document/${DOCUMENT_ONLY_KEY}`;
  return {
    activitypub: (href) => `<link rel="alternate" type="application/activity+json" href="${href}">`,
    // What the ATmosphere plugin writes on a post: the document, the publication, and the Bluesky post.
    atproto: [
      `<link rel="site.standard.document" href="${document}">`,
      `<link rel="site.standard.publication" href="${publication}">`,
      `<meta name="at:canonical" content="${document}">`,
      `<meta name="at:alternate" content="at://${ALICE}/app.bsky.feed.post/${POST_KEY}">`,
    ].join("\n"),
    documentOnly: [
      `<link rel="site.standard.document" href="${documentOnly}">`,
      `<meta name="at:canonical" content="${documentOnly}">`,
    ].join("\n"),
    unshared: `<link rel="site.standard.document" href="at://${ALICE}/site.standard.document/${UNSHARED_DOCUMENT_KEY}">`,
    publication: `<link rel="site.standard.publication" href="${publication}">`,
    note: `${origin}/notes/1`,
    zed: `${origin}/users/zed`,
    dana: `${origin}/users/dana`,
  };
}

const page = (title, head) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${title}</title>
${head}
</head><body><article><h1>${title}</h1><p>A web page, as a blog would write it.</p></article></body></html>`;

/** The pages, by name: the head they carry. */
function pages(origin) {
  const t = tags(origin);
  return {
    "post-fedi": ["An article on the Fediverse", t.activitypub(t.note)],
    "post-atproto": ["An article on Bluesky", t.atproto],
    "post-both": ["An article on both", [t.activitypub(t.note), t.atproto].join("\n")],
    "post-document-only": ["A document without a Bluesky post link", t.documentOnly],
    "post-unshared": ["A document nobody shared", t.unshared],
    "post-negotiated": ["An article that answers ActivityPub", ""],
    "post-plain": ["An ordinary page", ""],
    "post-nocors": ["A page that keeps to itself", [t.activitypub(t.note), t.atproto].join("\n")],
    "post-blocked": ["A page the browser may not read", ""],
    "home-both": ["A blog", [t.activitypub(t.zed), t.publication].join("\n")],
    "author-fedi": ["An author", t.activitypub(t.dana)],
  };
}

/**
 * Answers a `/site/<name>/` page, or returns false. `send(res, status, body, type)` is the mock's own
 * writer (it adds CORS), `origin` this server's address, and `note(address)` an ActivityPub object it serves.
 */
export function site(req, res, url, { send, origin, note }) {
  const name = /^\/site\/([a-z-]+)\/$/u.exec(url.pathname)?.[1];
  const found = name && pages(origin)[name];
  if (!found || req.method !== "GET") return false;
  const [title, head] = found;
  const wantsActivity = /activity\+json|ld\+json/u.test(req.headers.accept ?? "");
  if (name === "post-negotiated" && wantsActivity) {
    return (
      send(
        res,
        200,
        { ...note(`${origin}/notes/1`), id: `${origin}${url.pathname}` },
        "application/activity+json",
      ) ?? true
    );
  }
  if (name === "post-nocors" || name === "post-blocked") {
    // No Access-Control-Allow-Origin: the browser won't let another page read it.
    res.writeHead(200, { "Content-Type": HTML, "Cache-Control": "no-store" });
    res.end(page(title, head));
    return true;
  }
  return send(res, 200, page(title, head), HTML) ?? true;
}

/** The pages as `[label, path]` pairs, for the dev index. */
export const SITE_LINKS = [
  ["Article naming its ActivityPub object", "/site/post-fedi/"],
  ["Article naming its Bluesky post (ATmosphere)", "/site/post-atproto/"],
  ["Article naming both", "/site/post-both/"],
  ["Document with its Bluesky post in the record", "/site/post-document-only/"],
  ["Document never shared on Bluesky", "/site/post-unshared/"],
  ["Article that answers ActivityPub by content negotiation", "/site/post-negotiated/"],
  ["Ordinary page, no tags", "/site/post-plain/"],
  ["Page that doesn't allow other pages to read it", "/site/post-nocors/"],
  ["Unreadable page found by the card service (atproto)", "/site/post-blocked/"],
  ["Blog front page (actor and publication)", "/site/home-both/"],
  ["Author page (ActivityPub actor)", "/site/author-fedi/"],
];
