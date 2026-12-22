import { readJson } from "../http.js";
import { requestSignal } from "../signal.js";
import { httpsUrl } from "../url.js";
import { APPVIEW } from "./config.js";
import { atIdentifier } from "./link.js";
import { serverOf } from "./repo.js";

// Finds the long-form record of a page that can't be read (a site without CORS), from its address alone.
// atproto has no index from web addresses to records, so this works when the site's domain, or one above
// it, is the publisher's handle: that account's `site.standard.publication` must name the site, and one of
// its `site.standard.document` records the rest of the address.

const PUBLICATION = "site.standard.publication";
const DOCUMENT = "site.standard.document";
// How far to go: the host and two domains above it, and this many pages of documents (which carry their text).
const HOSTS = 3;
const PAGES = 10;
const PAGE = 50;
const LIMIT = 5000000;

const trimmed = (path) => path.replace(/\/+$/u, "");

async function get(server, method, params) {
  const url = new URL(`/xrpc/${method}`, server);
  for (const [name, value] of Object.entries(params)) url.searchParams.set(name, value);
  const response = await fetch(url, { credentials: "omit", signal: requestSignal() });
  return response.ok ? readJson(response, LIMIT) : null;
}

/** The host and the domains above it, as far as they can be handles (two labels at least). */
function handlesOf(hostname) {
  const labels = hostname.split(".");
  return labels
    .slice(0, -1)
    .map((_, index) => atIdentifier(labels.slice(index).join(".")))
    .filter(Boolean)
    .slice(0, HOSTS);
}

/** The path below a publication's address, or null when the page isn't under it. */
function pathUnder(publication, page) {
  const base = httpsUrl(publication?.value?.url);
  if (base?.origin !== page.origin) return null;
  const root = trimmed(base.pathname);
  return page.pathname.startsWith(`${root}/`) ? trimmed(page.pathname.slice(root.length)) : null;
}

/** The account's document published at `page`, under one of its publications. */
async function documentOf(did, page) {
  const server = await serverOf(did);
  if (!server) return null;
  const list = (collection, limit, after) =>
    get(server, "com.atproto.repo.listRecords", {
      repo: did,
      collection,
      limit,
      ...(after && { cursor: after }),
    });

  const paths = new Map();
  for (const publication of (await list(PUBLICATION, 100))?.records ?? []) {
    const path = pathUnder(publication, page);
    if (path) paths.set(publication.uri, path);
  }
  if (!paths.size) return null;
  const matches = (record) => {
    const { site, path } = record?.value ?? {};
    return typeof path === "string" && paths.get(site) === trimmed(`/${path.replace(/^\/+/u, "")}`);
  };

  // Some sites (Leaflet) end the address with the record's own key, which spares reading the list.
  const rkey = trimmed(page.pathname).split("/").pop();
  const direct = await get(server, "com.atproto.repo.getRecord", {
    repo: did,
    collection: DOCUMENT,
    rkey,
  });
  if (matches(direct)) return direct;

  let cursor;
  for (let index = 0; index < PAGES; index++) {
    const body = await list(DOCUMENT, PAGE, cursor);
    const found = body?.records?.find(matches);
    if (found) return found;
    cursor = body?.cursor;
    if (!cursor) break;
  }
  return null;
}

/** The `site.standard.document` record (`{ uri, value }`) published at `href`, or null. */
export async function documentAt(href) {
  const page = httpsUrl(href);
  if (!page) return null;
  for (const handle of handlesOf(page.hostname)) {
    const did = (await get(APPVIEW, "com.atproto.identity.resolveHandle", { handle }))?.did;
    if (!atIdentifier(did)?.startsWith("did:")) continue;
    const found = await documentOf(did, page);
    if (found) return found;
  }
  return null;
}
