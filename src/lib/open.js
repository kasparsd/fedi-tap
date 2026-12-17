import { previewTarget } from "./activitypub/activity.js";
import { Problem } from "./problem.js";

/** The address a link names itself by, read from the link's own server with an ActivityPub `Accept`. */
const canonicalAddress = (href) => previewTarget(href).then((object) => object.id);

/**
 * Opens a link through the account's server (`resolve(address)`), and when the server can't, asks the
 * link itself what it is. Some sites answer ActivityPub only to an `Accept` header and name the post by
 * another address (`manton.org` for `www.manton.org`), and the server may find that address where it
 * couldn't find the one shared. The first failure is the one reported when that doesn't help either.
 */
export async function openLink(href, resolve, canonicalOf = canonicalAddress) {
  try {
    return await resolve(href);
  } catch (failure) {
    // A session that ended, a cancelled lookup or a timeout is not a link the server couldn't find.
    if (!(failure instanceof Problem) || failure.sessionEnded) throw failure;
    const canonical = await canonicalOf(href).catch(() => null);
    if (!canonical || canonical === href) throw failure;
    return resolve(canonical).catch(() => {
      throw failure;
    });
  }
}
