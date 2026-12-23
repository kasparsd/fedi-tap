import { hasRel, readPage } from "../head.js";
import { readJson } from "../http.js";
import { Problem } from "../problem.js";
import { requestSignal } from "../signal.js";
import { httpsUrl } from "../url.js";
import { cardTags } from "./card.js";
import { PLC_DIRECTORY } from "./config.js";
import { previewAtLink } from "./read.js";

// A web page that is also an atproto post: a WordPress site with the ATmosphere plugin names its record in
// the page's head, `<meta name="at:alternate">` for the Bluesky post that carries the conversation and
// `<link rel="site.standard.document">` for the long-form record, the way an ActivityPub site names its own.
// A named record counts only when it leads back to the page.

const AT_URI = /^at:\/\/(did:[a-z0-9:]+)\/([A-Za-z0-9.]+)\/([A-Za-z0-9._:~-]+)$/u;

/**
 * The records a page names, as `at://` addresses (undefined for any it doesn't): `alternate`, the Bluesky
 * post that carries the conversation; `document`, the long-form record; and `publication`, the site's
 * own account (what a front page names).
 */
export function pageRecords(tags) {
  // Sites differ in what they put in a tag (Leaflet names its publication in `at:alternate`), so an
  // address counts only when its collection is the one looked for.
  const meta = (name, collection) =>
    tags.find(
      (tag) =>
        tag.tag === "meta" &&
        tag.name === name &&
        AT_URI.exec(tag.content ?? "")?.[2] === collection,
    )?.content;
  const link = (rel, pattern) =>
    tags.find((tag) => hasRel(tag, rel) && pattern.test(tag.href ?? ""))?.href;
  return {
    alternate: meta("at:alternate", "app.bsky.feed.post"),
    document:
      link("site.standard.document", AT_URI) ?? meta("at:canonical", "site.standard.document"),
    publication: link("site.standard.publication", AT_URI),
  };
}

/** The server that holds a DID's repository, from its document in the directory (or at the site, for `did:web`). */
async function serverOf(did) {
  const address = did.startsWith("did:web:")
    ? new URL(`https://${did.slice(8)}/.well-known/did.json`)
    : new URL(`./${did}`, PLC_DIRECTORY);
  const response = await fetch(address, { credentials: "omit", signal: requestSignal() });
  const document = response.ok ? await readJson(response, 200000) : null;
  const service = document?.service?.find?.(
    (entry) => entry?.id?.endsWith("#atproto_pds") && entry.type === "AtprotoPersonalDataServer",
  );
  return httpsUrl(service?.serviceEndpoint);
}

/**
 * The author of a document that names no Bluesky post, as a target with a `notice` saying why the page
 * itself can't be acted on. Throws when the author has no Bluesky profile.
 */
async function authorOf(document, link) {
  const [, repo] = AT_URI.exec(document);
  const author = await previewAtLink(`at://${repo}`).catch(() => {
    throw new Problem(
      "No Bluesky post to act on",
      "This page is published to atproto, but not shared as a Bluesky post.",
    );
  });
  return {
    ...author,
    link,
    notice:
      "No Bluesky post was found for this page, so this is its author. You can follow them, but not like or reply to the page.",
  };
}

/** A record, read from its author's own server. */
async function recordOf(address) {
  const [, repo, collection, rkey] = AT_URI.exec(address);
  const server = await serverOf(repo);
  if (!server) return undefined;
  const url = new URL("/xrpc/com.atproto.repo.getRecord", server);
  for (const [name, value] of Object.entries({ repo, collection, rkey })) {
    url.searchParams.set(name, value);
  }
  const response = await fetch(url, { credentials: "omit", signal: requestSignal() });
  const record = response.ok ? await readJson(response, 200000) : null;
  return record?.value;
}

const trim = (value) => value.replace(/\/+$/u, "");

/** Whether `url` is the address of `page`: its origin, path and, when `url` has one, query. */
const sameAddress = (url, page) =>
  url.origin === page.origin &&
  trim(url.pathname) === trim(page.pathname) &&
  (!url.search || url.search === page.search);

/**
 * The document record at `address`, when it says it is published at `page`: its publication's `url` (or
 * its own `site`) and its `path` make the page's address.
 */
async function documentAt(address, page) {
  const record = await recordOf(address);
  const site = record?.site;
  const base = httpsUrl(AT_URI.test(site ?? "") ? (await recordOf(site))?.url : site);
  if (!base) return undefined;
  const path = typeof record.path === "string" ? record.path.replace(/^\/+/u, "") : "";
  return sameAddress(new URL(`${trim(base.href)}/${path}`), page) ? record : undefined;
}

/** Whether `page` is the publication's front page or under it, by the record at `address`. */
async function publicationCovers(address, page) {
  const base = httpsUrl((await recordOf(address))?.url);
  if (!base) return false;
  const root = trim(base.pathname);
  return (
    page.origin === base.origin &&
    (trim(page.pathname) === root || page.pathname.startsWith(`${root}/`))
  );
}

/** Whether the Bluesky post at `address` links to `page`, in its card or its text. */
async function postLinks(address, page) {
  const record = await recordOf(address);
  const links = [
    record?.embed?.external?.uri,
    record?.embed?.media?.external?.uri,
    ...[record?.facets]
      .flat()
      .flatMap((facet) => facet?.features ?? [])
      .map((feature) => feature?.uri),
  ];
  return links.some((link) => {
    const url = httpsUrl(link);
    return Boolean(url) && sameAddress(url, page);
  });
}

/**
 * The records a page names that lead back to it, since any page can name anyone's: a document published
 * at its address, else a publication whose `url` covers it, and a Bluesky post by the same author as one
 * of those, or else one that links to the page. `companion` is the post the document itself names.
 */
async function confirmed(named, page) {
  const holds = (check) => check.catch(() => undefined);
  const record = named.document ? await holds(documentAt(named.document, page)) : undefined;
  const document = record ? named.document : undefined;
  const publication =
    !document && named.publication && (await holds(publicationCovers(named.publication, page)))
      ? named.publication
      : undefined;
  const author = AT_URI.exec(document ?? publication ?? "")?.[1];
  const alternate =
    named.alternate &&
    (AT_URI.exec(named.alternate)[1] === author || (await holds(postLinks(named.alternate, page))))
      ? named.alternate
      : undefined;
  const uri = record?.bskyPostRef?.uri;
  return {
    records: { alternate, document, publication },
    companion: AT_URI.test(uri ?? "") ? uri : undefined,
  };
}

/**
 * Reads a web page that names its atproto record and opens what it names, as a target whose `link` is the
 * page itself: the Bluesky post of an article (`at:alternate`, or the document's `bskyPostRef`), its author
 * when it has none, or, for a front page that names only its publication, the account that publishes it.
 * Returns null when the page names nothing that leads back to it. A page the browser may not read is asked
 * about through Bluesky's card service.
 */
export async function previewPage(href, seen) {
  const read = await readPage(href);
  if (!read) return null;
  const tags = read.blocked ? await cardTags(read.page.href).catch(() => []) : read.tags;
  const named = pageRecords(tags);
  const { records, companion } = await confirmed(named, read.servedAt ?? read.page);
  // For the debug page: whether the card service had to be asked, what was named and what counts.
  seen?.({ blocked: Boolean(read.blocked), named, records });
  const { alternate, document, publication } = records;
  const post = alternate ?? companion;
  if (post) return { ...(await previewAtLink(post)), link: read.page.href };
  if (document) return authorOf(document, read.page.href);
  const account = AT_URI.exec(publication ?? "")?.[1];
  return account ? { ...(await previewAtLink(`at://${account}`)), link: read.page.href } : null;
}
