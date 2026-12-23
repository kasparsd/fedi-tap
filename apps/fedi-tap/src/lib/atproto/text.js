import { countGraphemes } from "../compose.js";

// A Bluesky post is plain text plus facets: byte ranges (UTF-8) of the text that are a link, a mention
// (by DID) or a hashtag. Nothing is linked unless a facet says so.

/** Bluesky's limit for a post, in graphemes. The server also limits the text to 3000 bytes. */
export const MAX_GRAPHEMES = 300;
export const MAX_BYTES = 3000;

/** How long a post is: graphemes, with a link counting as the characters it is written with. */
export const countPost = (text) => countGraphemes(text.trim());

const encoder = new TextEncoder();
const bytes = (text) => encoder.encode(text).length;

const LINK = /(^|[\s(])(https?:\/\/[^\s]+)/giu;
// A handle is names joined by dots, as in `alice.bsky.social`; a mention follows a space, a bracket or the start.
const MENTION =
  /(^|[\s(])@((?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?)(?![\w@-])/giu;
// A hashtag is not only digits, and the punctuation of a sentence after it is not part of it.
const TAG = /(^|\s)#([^\s#.,;:!?()[\]"']*[^\s#.,;:!?()[\]"'\d][^\s#.,;:!?()[\]"']*)/gu;

// Punctuation that ends a sentence rather than an address.
const trimmed = (link) => {
  let end = link.length;
  while (end > 0 && /[.,;:!?'"]/u.test(link[end - 1])) end -= 1;
  // A closing bracket belongs to the link only when it opened one inside it.
  while (end > 0 && link[end - 1] === ")" && !link.slice(0, end).includes("(")) end -= 1;
  return link.slice(0, end);
};

/**
 * The facets of `text`. `lookup(handle)` gives a mentioned handle's DID (or null for a handle that
 * doesn't exist, which then stays plain text). Each facet's byte range is that of its own text.
 */
export async function facetsOf(text, lookup) {
  const found = [];
  const mark = (match, lead, body, feature) => {
    const start = match.index + lead.length;
    const before = text.slice(0, start);
    found.push({
      index: { byteStart: bytes(before), byteEnd: bytes(before) + bytes(body) },
      features: [feature],
    });
  };

  for (const match of text.matchAll(LINK)) {
    const link = trimmed(match[2]);
    if (!URL.canParse(link)) continue;
    mark(match, match[1], link, { $type: "app.bsky.richtext.facet#link", uri: new URL(link).href });
  }

  const mentions = [...text.matchAll(MENTION)];
  const dids = await Promise.all(mentions.map((match) => lookup(match[2].toLowerCase())));
  mentions.forEach((match, at) => {
    if (dids[at]) {
      mark(match, match[1], `@${match[2]}`, {
        $type: "app.bsky.richtext.facet#mention",
        did: dids[at],
      });
    }
  });

  for (const match of text.matchAll(TAG)) {
    if (match[2].length > 64) continue;
    mark(match, match[1], `#${match[2]}`, { $type: "app.bsky.richtext.facet#tag", tag: match[2] });
  }

  // A link's own text can hold what looks like a mention or a tag: the first facet of a range wins.
  found.sort((a, b) => a.index.byteStart - b.index.byteStart);
  const kept = [];
  for (const facet of found) {
    if (!kept.length || facet.index.byteStart >= kept.at(-1).index.byteEnd) kept.push(facet);
  }
  return kept;
}

/** True when the text is more than the server takes: too many graphemes or bytes. */
export const tooLong = (text) => countPost(text) > MAX_GRAPHEMES || bytes(text.trim()) > MAX_BYTES;
