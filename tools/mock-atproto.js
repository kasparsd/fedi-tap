// The atproto half of the mock server (tools/mock-server.js): what a page under test can read without
// signing in. Three parts, each answering as the real one does:
//
//   - the public AppView (`/xrpc/app.bsky.actor.getProfile`, `app.bsky.feed.getPosts`), CORS open;
//   - a PDS record read (`/xrpc/com.atproto.repo.getRecord`), for the long-form records below;
//   - a WordPress site running the Automattic ATmosphere plugin: a post page whose head links its
//     `site.standard.document` and `site.standard.publication` records, the publication's well-known
//     address and the site's DID.
//
// The page reaches the AppView at this origin through VITE_ATPROTO_APPVIEW (see playwright.config.js),
// and the web client's pages (`/profile/<handle>/post/<rkey>`) through VITE_ATPROTO_CLIENT_HOSTS.
// Sign-in (OAuth with PAR and DPoP) and writing records are not here yet: see docs/plans/atproto.md.
//
// What the ATmosphere plugin does here follows its developer documentation (FEDERATION.md and
// docs/developer-docs.md in Automattic/wordpress-atmosphere). Field names of the document record and
// the body of the well-known answer were not confirmed against its source.

const did = (letter) => `did:plc:${letter.repeat(24)}`;

export const ACCOUNTS = {
  "alice.test": { did: did("a"), displayName: "Alice", description: "Writes about the open web." },
  "bob.test": { did: did("b"), displayName: "Bob", description: "" },
};

const POST_KEY = "3kpostaaaaaaa";
const DOCUMENT_KEY = "3kdocumentaaa";
const PUBLICATION_KEY = "3kpublication";

const POSTS = {
  [`at://${did("a")}/app.bsky.feed.post/${POST_KEY}`]: {
    cid: "bafyreiaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
    author: "alice.test",
    text: "Hello from the mock Bluesky.",
    createdAt: "2026-11-17T10:00:00.000Z",
  },
};

/** The `site.standard` records an ATmosphere site publishes, and the companion post that links them. */
function records(origin) {
  const alice = ACCOUNTS["alice.test"].did;
  return {
    [`${alice}/site.standard.publication/${PUBLICATION_KEY}`]: {
      $type: "site.standard.publication",
      url: origin,
      name: "Mock WordPress",
    },
    [`${alice}/site.standard.document/${DOCUMENT_KEY}`]: {
      $type: "site.standard.document",
      site: `at://${alice}/site.standard.publication/${PUBLICATION_KEY}`,
      path: "/blog/hello-atproto/",
      title: "Hello, atproto",
      publishedAt: "2026-11-17T09:00:00.000Z",
      textContent: "A long post about publishing to the open social web.",
      bskyPostRef: {
        uri: `at://${alice}/app.bsky.feed.post/${POST_KEY}`,
        cid: POSTS[`at://${alice}/app.bsky.feed.post/${POST_KEY}`].cid,
      },
    },
  };
}

const byActor = (actor) =>
  Object.entries(ACCOUNTS).find(([handle, account]) => handle === actor || account.did === actor);

function profileView([handle, account]) {
  return {
    did: account.did,
    handle,
    displayName: account.displayName,
    description: account.description,
    indexedAt: "2026-11-01T00:00:00.000Z",
  };
}

/** The post page of an ATmosphere site: the head tags the plugin adds to a singular post. */
function blogPage(origin) {
  const alice = ACCOUNTS["alice.test"].did;
  const document = `at://${alice}/site.standard.document/${DOCUMENT_KEY}`;
  const publication = `at://${alice}/site.standard.publication/${PUBLICATION_KEY}`;
  const post = `at://${alice}/app.bsky.feed.post/${POST_KEY}`;
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Hello, atproto</title>
<link rel="site.standard.document" href="${document}">
<link rel="site.standard.publication" href="${publication}">
<meta name="at:canonical" content="${document}">
<meta name="at:alternate" content="${post}">
</head><body><article><h1>Hello, atproto</h1><p>A long post about publishing to the open social web.</p></article>
<p><a href="${origin}/">Home</a></p></body></html>`;
}

/**
 * Answers an atproto route or returns false. `send(res, status, body, type)` is the mock's own writer
 * (it adds CORS), `origin` is this server's address.
 */
export function atproto(req, res, url, { send, origin }) {
  if (req.method !== "GET") return false;
  const path = url.pathname;

  if (path === "/xrpc/app.bsky.actor.getProfile") {
    const found = byActor(url.searchParams.get("actor"));
    return (
      send(
        res,
        found ? 200 : 400,
        found ? profileView(found) : { error: "InvalidRequest", message: "Profile not found" },
      ) ?? true
    );
  }

  if (path === "/xrpc/app.bsky.feed.getPosts") {
    const posts = url.searchParams
      .getAll("uris")
      .filter((uri) => Object.hasOwn(POSTS, uri))
      .map((uri) => {
        const { cid, author, text, createdAt } = POSTS[uri];
        const [handle, account] = byActor(author);
        return {
          uri,
          cid,
          author: profileView([handle, account]),
          record: { $type: "app.bsky.feed.post", text, createdAt },
          indexedAt: createdAt,
        };
      });
    return send(res, 200, { posts }) ?? true;
  }

  if (path === "/xrpc/com.atproto.repo.getRecord") {
    const { searchParams } = url;
    const key = `${searchParams.get("repo")}/${searchParams.get("collection")}/${searchParams.get("rkey")}`;
    const value = records(origin)[key];
    return (
      send(
        res,
        value ? 200 : 400,
        value ? { uri: `at://${key}`, value } : { error: "RecordNotFound" },
      ) ?? true
    );
  }

  // The ATmosphere plugin's WordPress site.
  if (path === "/blog/hello-atproto/") {
    return send(res, 200, blogPage(origin), "text/html; charset=utf-8") ?? true;
  }
  if (path === "/.well-known/site.standard.publication") {
    const alice = ACCOUNTS["alice.test"].did;
    return (
      send(res, 200, `at://${alice}/site.standard.publication/${PUBLICATION_KEY}`, "text/plain") ??
      true
    );
  }
  if (path === "/.well-known/atproto-did") {
    return send(res, 200, ACCOUNTS["alice.test"].did, "text/plain") ?? true;
  }
  return false;
}
