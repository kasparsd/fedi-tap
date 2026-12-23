import { hasRel, readPage } from "../head.js";
import { previewTarget } from "./activity.js";

/**
 * The ActivityPub object a web page names for itself: `<link rel="alternate" type="application/activity+json">`
 * in its head, as the WordPress ActivityPub plugin and Mastodon's own pages write it. Resolved against the
 * page's address, and null when the page names none.
 */
export const alternateOf = async (href) => alternateIn(await readPage(href));

/** The same, from a page already read (`readPage`). */
export function alternateIn(read) {
  const tag = read?.tags.find(
    (entry) =>
      hasRel(entry, "alternate") &&
      /^application\/(?:activity\+json|ld\+json)/iu.test(entry.type ?? "") &&
      entry.href,
  );
  try {
    return tag ? new URL(tag.href, read.page).href : null;
  } catch {
    return null;
  }
}

/**
 * Opens a link as ActivityPub: asked for it directly, and when the page answers as a web page, through
 * the object it names for itself. The first failure is the one reported when neither works.
 */
export async function previewLinked(href) {
  try {
    return await previewTarget(href);
  } catch (failure) {
    const alternate = await alternateOf(href).catch(() => null);
    if (!alternate || alternate === href) throw failure;
    return previewTarget(alternate).catch(() => {
      throw failure;
    });
  }
}
