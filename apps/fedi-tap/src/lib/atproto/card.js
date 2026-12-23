import { readJson } from "../http.js";
import { requestSignal } from "../signal.js";
import { CARDYB } from "./config.js";

// Bluesky's link card service (cardyb) reads a page on its own server, so it can say what a page's head
// names when the browser may not read it (no CORS). It is not a documented API, and asking it tells
// Bluesky the whole link: see "Privacy and security" in the README.

/** What cardyb found in the head of the page at `href`, as tags `pageRecords` reads. Empty when unknown. */
export async function cardTags(href) {
  const url = new URL("/v1/extract", CARDYB);
  url.searchParams.set("url", href);
  const response = await fetch(url, {
    credentials: "omit",
    referrerPolicy: "no-referrer",
    signal: requestSignal(),
  });
  // The answer carries the records it found, a long article's text among them.
  const card = response.ok ? await readJson(response, 5000000) : null;
  const list = (value) => (Array.isArray(value) ? value : []);
  return [
    ...list(card?.at_tags).map((tag) => ({ tag: "meta", name: tag?.name, content: tag?.uri })),
    // A page's `<link>` tags are only listed as the records they led to.
    ...list(card?.associated_refs).flatMap((ref) =>
      ["site.standard.document", "site.standard.publication"]
        .filter((rel) => String(ref?.uri).split("/")[3] === rel)
        .map((rel) => ({ tag: "link", rel, href: ref.uri })),
    ),
  ];
}
