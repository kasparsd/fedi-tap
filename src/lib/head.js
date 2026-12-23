import { requestSignal } from "./signal.js";
import { httpsUrl } from "./url.js";

// What a web page says about itself in its `<head>`: the `<link>` and `<meta>` tags that name the same
// thing on another network (an ActivityPub object, an atproto record). Read as text, never as markup.

const HEAD = 256 * 1024;

/** The head of a page as text, read no further than the end of `<head>` or 256 kB. */
async function readHead(response) {
  const reader = response.body?.getReader();
  if (!reader) return (await response.text()).slice(0, HEAD);
  const decoder = new TextDecoder();
  let text = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    text += decoder.decode(value, { stream: true });
    if (text.length > HEAD || /<\/head\s*>/iu.test(text)) {
      reader.cancel().catch(() => {});
      break;
    }
  }
  return text;
}

/** The attributes of every `<link>` and `<meta>` tag of the markup, as `{ tag, ...attributes }`. */
export function headTags(markup) {
  const tags = [];
  for (const [whole, tag] of markup.matchAll(/<(link|meta)\b[^>]*>/giu)) {
    const attributes = { tag: tag.toLowerCase() };
    for (const [, name, double, single] of whole.matchAll(
      /([a-z][a-z0-9:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/giu,
    )) {
      attributes[name.toLowerCase()] = double ?? single;
    }
    tags.push(attributes);
  }
  return tags;
}

/** Whether a `rel` attribute lists `word` (it is a space-separated list). */
export const hasRel = (tag, word) =>
  tag.tag === "link" && (tag.rel ?? "").toLowerCase().split(/\s+/u).includes(word);

/**
 * The tags in the head of an HTML page at `href`, or null when there is none to read: not HTTPS, not HTML,
 * or an error. A request the browser didn't let through (a site that doesn't allow this page to read it,
 * or no answer at all) is `blocked`, with no tags.
 */
export async function readPage(href) {
  const page = httpsUrl(href);
  if (!page) return null;
  const response = await fetch(page, {
    headers: { Accept: "text/html" },
    credentials: "omit",
    cache: "no-store",
    signal: requestSignal(),
  }).catch(() => null);
  if (!response) return { page, tags: [], blocked: true };
  if (!response.ok || !/html/iu.test(response.headers.get("Content-Type") ?? "")) return null;
  // `servedAt` is where the head came from, after any redirect.
  return {
    page,
    servedAt: httpsUrl(response.url) ?? page,
    tags: headTags(await readHead(response)),
  };
}
