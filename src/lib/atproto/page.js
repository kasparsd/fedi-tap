import { hasRel, readPage } from "../head.js";
import { readJson } from "../http.js";
import { Problem } from "../problem.js";
import { requestSignal } from "../signal.js";
import { httpsUrl } from "../url.js";
import { documentAt } from "./address.js";
import { previewAtLink } from "./read.js";
import { serverOf } from "./repo.js";

// A web page that is also an atproto post: a WordPress site with the ATmosphere plugin names its record in
// the page's head, `<meta name="at:alternate">` for the Bluesky post that carries the conversation and
// `<link rel="site.standard.document">` for the long-form record, the way an ActivityPub site names its own.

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

/** The Bluesky post a long-form document links to (`bskyPostRef`), read from its author's own server. */
async function companionOf(document) {
  const [, repo, collection, rkey] = AT_URI.exec(document);
  const server = await serverOf(repo);
  if (!server) return undefined;
  const url = new URL("/xrpc/com.atproto.repo.getRecord", server);
  for (const [name, value] of Object.entries({ repo, collection, rkey })) {
    url.searchParams.set(name, value);
  }
  const response = await fetch(url, { credentials: "omit", signal: requestSignal() });
  const record = response.ok ? await readJson(response, 200000) : null;
  const uri = record?.value?.bskyPostRef?.uri;
  return AT_URI.test(uri ?? "") ? uri : undefined;
}

const unshared = () =>
  new Problem(
    "No Bluesky post to act on",
    "This page is published to atproto, but not shared as a Bluesky post.",
  );

/** A page that can't be read, found by its address (`address.js`), as `previewPage` answers. */
async function previewAddress(href) {
  const record = await documentAt(href).catch(() => null);
  if (!record) return null;
  const post = record.value.bskyPostRef?.uri;
  if (!AT_URI.test(post ?? "")) throw unshared();
  return { ...(await previewAtLink(post)), link: httpsUrl(href).href };
}

/**
 * Reads a web page that names its atproto record and opens what it names, as a target whose `link` is the
 * page itself: the Bluesky post of an article (`at:alternate`, or the document's `bskyPostRef`), or, for a
 * front page that names only its publication, the account that publishes it. Returns null when the page
 * names nothing. A page that can't be read from here (a site that doesn't allow this page to read it) is
 * looked up by its address instead.
 */
export async function previewPage(href) {
  const read = await readPage(href);
  if (!read) return previewAddress(href);
  const { alternate, document, publication } = pageRecords(read.tags);
  const post =
    alternate ?? (document ? await companionOf(document).catch(() => undefined) : undefined);
  if (post) return { ...(await previewAtLink(post)), link: read.page.href };
  if (document) throw unshared();
  const account = /^at:\/\/(did:[a-z0-9:]+)\//u.exec(publication ?? "");
  return account ? { ...(await previewAtLink(`at://${account[1]}`)), link: read.page.href } : null;
}
