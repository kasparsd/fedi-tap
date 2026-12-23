// The atproto half of the mock server (tools/mock-server.js): what a page under test can read without
// signing in. Three parts, each answering as the real one does:
//
//   - the public AppView (`/xrpc/app.bsky.actor.getProfile`, `app.bsky.feed.getPosts`), CORS open;
//   - a PDS record read (`/xrpc/com.atproto.repo.getRecord`), for the long-form records below;
//   - Bluesky's link card service (`/v1/extract`), for a page the browser may not read;
//   - the well-known addresses of a WordPress site running the Automattic ATmosphere plugin (the publication's
//     `at://` address and the site's DID); the pages themselves, with their head tags, are in tools/mock-site.js.
//
// The page reaches the AppView and the identity directory at this origin through VITE_ATPROTO_APPVIEW and
// VITE_ATPROTO_PLC (see playwright.config.js), and the web client's pages (`/profile/<handle>/post/<rkey>`)
// through VITE_ATPROTO_CLIENT_HOSTS.
//
// The accounts' own server (a PDS with its authorization server) is this same process reached by another
// name, so its OAuth metadata doesn't collide with the ActivityPub server's at the same path:
//
//   - handle and DID resolution (`resolveHandle`, the directory's DID documents)
//   - OAuth with PKCE, PAR and DPoP-bound tokens (the proofs are not verified, only required to be present)
//   - `createRecord` and `deleteRecord` with a DPoP token; the records are listed at `/_dev/atproto-records`
//
// What the ATmosphere plugin does here follows its developer documentation (FEDERATION.md and
// docs/developer-docs.md in Automattic/wordpress-atmosphere). Field names of the document record and
// the body of the well-known answer were not confirmed against its source.

import { createHash } from "node:crypto";

const plc = (letter) => `did:plc:${letter.repeat(24)}`;

export const ACCOUNTS = {
  "alice.test": { did: plc("a"), displayName: "Alice", description: "Writes about the open web." },
  "bob.test": { did: plc("b"), displayName: "Bob", description: "" },
};

export const POST_KEY = "3kpostaaaaaaa";
export const DOCUMENT_KEY = "3kdocumentaaa";
/** A long-form document that was never shared as a Bluesky post: nothing to act on. */
export const UNSHARED_DOCUMENT_KEY = "3kunsharedaaa";
// For /site/post-blocked/ on the other host name (`pds.`), so another origin than the page's.
export const BLOCKED_DOCUMENT_KEY = "3kblockedaaaa";
const BLOCKED_PUBLICATION_KEY = "3kblockedpubl";
export const PUBLICATION_KEY = "3kpublication";
export const DOCUMENT_ONLY_KEY = "3kdoconlyaaaa";

export const ALICE = ACCOUNTS["alice.test"].did;

const POSTS = {
  [`at://${plc("a")}/app.bsky.feed.post/${POST_KEY}`]: {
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
      path: "/site/post-atproto/",
      title: "Hello, atproto",
      publishedAt: "2026-11-17T09:00:00.000Z",
      textContent: "A long post about publishing to the open social web.",
      bskyPostRef: {
        uri: `at://${alice}/app.bsky.feed.post/${POST_KEY}`,
        cid: POSTS[`at://${alice}/app.bsky.feed.post/${POST_KEY}`].cid,
      },
    },
    [`${alice}/site.standard.document/${DOCUMENT_ONLY_KEY}`]: {
      $type: "site.standard.document",
      site: `at://${alice}/site.standard.publication/${PUBLICATION_KEY}`,
      path: "/site/post-document-only/",
      title: "Hello again, atproto",
      publishedAt: "2026-11-17T09:30:00.000Z",
      bskyPostRef: {
        uri: `at://${alice}/app.bsky.feed.post/${POST_KEY}`,
        cid: POSTS[`at://${alice}/app.bsky.feed.post/${POST_KEY}`].cid,
      },
    },
    [`${alice}/site.standard.publication/${BLOCKED_PUBLICATION_KEY}`]: {
      $type: "site.standard.publication",
      url: pdsOrigin(origin),
      name: "Mock blog",
    },
    [`${alice}/site.standard.document/${BLOCKED_DOCUMENT_KEY}`]: {
      $type: "site.standard.document",
      site: `at://${alice}/site.standard.publication/${BLOCKED_PUBLICATION_KEY}`,
      path: "/site/post-blocked/",
      title: "Can't be read from the page",
      publishedAt: "2026-11-19T09:00:00.000Z",
      bskyPostRef: {
        uri: `at://${alice}/app.bsky.feed.post/${POST_KEY}`,
        cid: POSTS[`at://${alice}/app.bsky.feed.post/${POST_KEY}`].cid,
      },
    },
    [`${alice}/site.standard.document/${UNSHARED_DOCUMENT_KEY}`]: {
      $type: "site.standard.document",
      site: `at://${alice}/site.standard.publication/${PUBLICATION_KEY}`,
      path: "/site/post-unshared/",
      title: "Not shared",
      publishedAt: "2026-11-18T09:00:00.000Z",
      textContent: "A long post nobody shared on Bluesky.",
    },
  };
}

/**
 * The accounts' own server: this process by another name, `pds.` before the page's. The OAuth library
 * refuses a loopback or `.test` host for a web client, so a run that signs in needs PUBLIC_HOST set to a
 * name that resolves here (the end-to-end project does this with Chromium's host resolver rules).
 */
const pdsOrigin = (origin) => {
  const url = new URL(origin);
  url.hostname = `pds.${url.hostname}`;
  return url.origin;
};

/** The client's own description, as the page publishes it (`public/client-metadata.json`). */
const clientMetadata = (origin) => ({
  client_id: `${origin}/client-metadata.json`,
  client_name: "FediTap (dev)",
  client_uri: `${origin}/`,
  redirect_uris: [`${origin}/`],
  grant_types: ["authorization_code", "refresh_token"],
  response_types: ["code"],
  scope: "atproto transition:generic",
  token_endpoint_auth_method: "none",
  application_type: "web",
  dpop_bound_access_tokens: true,
});

const written = []; // records created through createRecord, minus those deleted
const uploaded = []; // blobs sent through uploadBlob

/** Forgets the records and blobs written so far. */
export function resetAtproto() {
  written.length = 0;
  uploaded.length = 0;
}
const requests = new Map(); // request_uri -> the pushed authorization request
const codes = new Map(); // code -> { request, did }
const tokens = new Map(); // access token -> did
const refreshTokens = new Map(); // refresh token -> did
const random = () => Math.random().toString(36).slice(2) + Date.now().toString(36);

/** Hands out tokens bound to a DPoP key (the proof itself is not checked). */
function issue(did) {
  const access = `at-${random()}`;
  const refresh = `rt-${random()}`;
  tokens.set(access, did);
  refreshTokens.set(refresh, did);
  return {
    access_token: access,
    token_type: "DPoP",
    expires_in: 300,
    refresh_token: refresh,
    scope: "atproto transition:generic",
    sub: did,
  };
}

const form = async (req, readBody) => new URLSearchParams(await readBody(req));

/** The account's server: authorization server metadata, PAR, authorization, tokens, and repository writes. */
async function pds(req, res, url, { send, origin, server, readBody, readBytes }) {
  const path = url.pathname;
  if (path === "/.well-known/oauth-protected-resource") {
    return send(res, 200, { resource: server, authorization_servers: [server] });
  }
  if (path === "/.well-known/oauth-authorization-server") {
    return send(res, 200, {
      issuer: server,
      authorization_endpoint: `${server}/oauth/atproto-authorize`,
      token_endpoint: `${server}/oauth/atproto-token`,
      pushed_authorization_request_endpoint: `${server}/oauth/atproto-par`,
      require_pushed_authorization_requests: true,
      response_types_supported: ["code"],
      grant_types_supported: ["authorization_code", "refresh_token"],
      code_challenge_methods_supported: ["S256"],
      token_endpoint_auth_methods_supported: ["none"],
      scopes_supported: ["atproto", "transition:generic"],
      dpop_signing_alg_values_supported: ["ES256"],
      authorization_response_iss_parameter_supported: true,
      client_id_metadata_document_supported: true,
    });
  }
  if (path === "/oauth/atproto-par" && req.method === "POST") {
    const params = await form(req, readBody);
    if (!req.headers.dpop) return send(res, 400, { error: "invalid_dpop_proof" });
    if (params.get("client_id") !== `${origin}/client-metadata.json`) {
      return send(res, 400, { error: "invalid_client" });
    }
    const uri = `urn:ietf:params:oauth:request_uri:${random()}`;
    requests.set(uri, Object.fromEntries(params));
    return send(res, 201, { request_uri: uri, expires_in: 60 });
  }
  if (path === "/oauth/atproto-authorize") {
    const request = requests.get(url.searchParams.get("request_uri"));
    if (!request) return send(res, 400, "Unknown request.", "text/plain");
    const account = byActor(request.login_hint);
    return send(
      res,
      200,
      `<!doctype html><meta charset=utf-8><title>Authorize</title><h1>Authorize FediTap</h1>
<p>Sign in as <b>${account?.[0] ?? "someone"}</b>?</p>
<form method=post action="${server}/oauth/atproto-approve">
<input type=hidden name=request_uri value="${url.searchParams.get("request_uri")}">
<button name=decision value=approve>Approve</button> <button name=decision value=deny>Deny</button></form>`,
      "text/html; charset=utf-8",
    );
  }
  if (path === "/oauth/atproto-approve" && req.method === "POST") {
    const params = await form(req, readBody);
    const request = requests.get(params.get("request_uri"));
    if (!request) return send(res, 400, "Unknown request.", "text/plain");
    const back = new URL(request.redirect_uri);
    if (params.get("decision") === "approve") {
      const code = random();
      codes.set(code, { request, did: byActor(request.login_hint)?.[1].did });
      back.searchParams.set("code", code);
    } else {
      back.searchParams.set("error", "access_denied");
    }
    back.searchParams.set("state", request.state);
    back.searchParams.set("iss", server);
    return send(res, 302, "", "text/plain", { Location: back.href });
  }
  if (path === "/oauth/atproto-token" && req.method === "POST") {
    const params = await form(req, readBody);
    if (!req.headers.dpop) return send(res, 400, { error: "invalid_dpop_proof" });
    if (params.get("grant_type") === "refresh_token") {
      const did = refreshTokens.get(params.get("refresh_token"));
      refreshTokens.delete(params.get("refresh_token"));
      return did ? send(res, 200, issue(did)) : send(res, 400, { error: "invalid_grant" });
    }
    const entry = codes.get(params.get("code"));
    codes.delete(params.get("code"));
    const challenge = createHash("sha256")
      .update(params.get("code_verifier") ?? "")
      .digest("base64url");
    if (!entry?.did || entry.request.code_challenge !== challenge) {
      return send(res, 400, { error: "invalid_grant", error_description: "Bad code or verifier." });
    }
    return send(res, 200, issue(entry.did));
  }
  if (path === "/xrpc/com.atproto.repo.uploadBlob" && req.method === "POST") {
    const did = tokens.get(/^DPoP (\S+)$/u.exec(req.headers.authorization ?? "")?.[1]);
    if (!did || !req.headers.dpop) return send(res, 401, { error: "invalid_token" });
    const size = (await readBytes(req)).length;
    const mimeType = req.headers["content-type"] ?? "";
    const link = `bafkreib${String(uploaded.length).padStart(8, "a")}`;
    uploaded.push({ by: did, mimeType, size });
    return send(res, 200, { blob: { $type: "blob", ref: { $link: link }, mimeType, size } });
  }
  const write = /^\/xrpc\/com\.atproto\.repo\.(createRecord|deleteRecord)$/u.exec(path);
  if (write && req.method === "POST") {
    const did = tokens.get(/^DPoP (\S+)$/u.exec(req.headers.authorization ?? "")?.[1]);
    if (!did || !req.headers.dpop) return send(res, 401, { error: "invalid_token" });
    const body = JSON.parse((await readBody(req)) || "null");
    if (body?.repo !== did) return send(res, 403, { error: "Forbidden" });
    if (write[1] === "createRecord") {
      const rkey = body.rkey ?? `3k${random().slice(0, 11)}`;
      const uri = `at://${did}/${body.collection}/${rkey}`;
      written.push({ uri, by: did, collection: body.collection, rkey, record: body.record });
      return send(res, 200, {
        uri,
        cid: "bafyreiaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      });
    }
    const at = written.findIndex(
      (entry) =>
        entry.by === did && entry.rkey === body.rkey && entry.collection === body.collection,
    );
    if (at < 0) return send(res, 400, { error: "RecordNotFound" });
    written.splice(at, 1);
    return send(res, 200, {});
  }
  return false;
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

/**
 * Answers an atproto route or returns false. `send(res, status, body, type)` is the mock's own writer
 * (it adds CORS), `origin` is this server's address.
 */
export async function atproto(req, res, url, { send, origin, readBody, readBytes }) {
  const path = url.pathname;
  const server = pdsOrigin(origin);
  // HTTP/2 names the host in :authority, not Host.
  const host = req.headers[":authority"] ?? req.headers.host ?? "";
  if (new URL(`https://${host}`).hostname === new URL(server).hostname) {
    const handled = await pds(req, res, url, { send, origin, server, readBody, readBytes });
    if (handled !== false) return true;
  }
  if (path === "/client-metadata.json") {
    return send(res, 200, clientMetadata(origin)) ?? true;
  }
  if (path === "/_dev/atproto-records") return send(res, 200, written) ?? true;
  if (path === "/_dev/atproto-blobs") return send(res, 200, uploaded) ?? true;
  if (req.method !== "GET") return false;

  if (path === "/xrpc/com.atproto.identity.resolveHandle") {
    const found = byActor(url.searchParams.get("handle"));
    return (
      send(
        res,
        found ? 200 : 400,
        found
          ? { did: found[1].did }
          : { error: "InvalidRequest", message: "Unable to resolve handle" },
      ) ?? true
    );
  }

  // The identity directory: the DID document names the account's server.
  const didMatch = /^\/(did:plc:[a-z2-7]{24})$/u.exec(decodeURIComponent(path));
  if (didMatch) {
    const found = byActor(didMatch[1]);
    return (
      send(
        res,
        found ? 200 : 404,
        found
          ? {
              "@context": ["https://www.w3.org/ns/did/v1"],
              id: didMatch[1],
              alsoKnownAs: [`at://${found[0]}`],
              service: [
                { id: "#atproto_pds", type: "AtprotoPersonalDataServer", serviceEndpoint: server },
              ],
            }
          : { error: "NotFound" },
        "application/did+ld+json",
      ) ?? true
    );
  }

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

  if (path === "/xrpc/app.bsky.actor.searchActorsTypeahead") {
    const needle = (url.searchParams.get("q") ?? "").toLowerCase();
    const actors = Object.entries(ACCOUNTS)
      .filter(
        ([handle, account]) =>
          needle && `${handle} ${account.displayName}`.toLowerCase().includes(needle),
      )
      .map(profileView);
    return send(res, 200, { actors }) ?? true;
  }

  if (path === "/xrpc/app.bsky.feed.getAuthorFeed") {
    const actor = url.searchParams.get("actor");
    const feed = Object.entries(POSTS)
      .filter(([, post]) => byActor(post.author)?.[1].did === byActor(actor)?.[1].did)
      .map(([uri, { author, text, createdAt }]) => ({
        post: { uri, author: profileView(byActor(author)), record: { text, createdAt } },
      }));
    return send(res, 200, { feed }) ?? true;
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

  // Bluesky's link card service: only the one page it is needed for is known.
  if (path === "/v1/extract") {
    const known = url.searchParams.get("url") === `${server}/site/post-blocked/`;
    const uri = `at://${ALICE}/site.standard.document/${BLOCKED_DOCUMENT_KEY}`;
    return (
      send(res, 200, known ? { error: "", associated_refs: [{ uri }] } : { error: "Unknown" }) ??
      true
    );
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

  // The well-known addresses of an ATmosphere WordPress site (its pages are in tools/mock-site.js).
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
