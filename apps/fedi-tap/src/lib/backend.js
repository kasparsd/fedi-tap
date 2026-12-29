import { activitypub } from "./activitypub/index.js";
import { atproto } from "./atproto/index.js";
import { mastodon } from "./mastodon/index.js";
import { nostr } from "./nostr/index.js";
import { linkNotFound } from "./problem.js";

// A backend is one integration: everything FediTap knows about one kind of server lives in its own folder
// and is registered once in `BACKENDS` below. Nothing outside that folder and this list names a protocol.
// Every backend has `type`, `network` (the name of the network it is on, as a sentence writes it) and the parts of the account side it supports:
//
//   resolve(account, url, renew)                    -> target
//   outbox(account, target, renew, cursor)         -> { items, next }; the author's posts as text, a page at a time
//                                                      (`target.outbox` says where; `cursor` is an earlier `next`)
//   act(account, action, target, renew)             -> sent   ({ undo, ... }); like, repost, follow, bookmark
//   compose(account, draft, renew)                  -> sent   (never undone); a reply or a new post
//                                                      draft: { text, language, images, reply, visibility,
//                                                      profile, idempotencyKey }; `profile` is an explicit
//                                                      mention on a new post; a reply's visibility is never
//                                                      wider than the post it answers
//   composeText(text, reply, visibility)          -> outgoing plain text for the character counter
//   count(text)                                   -> how long a post is for the counter, when not counted as Mastodon does
//   people(account, query, renew, signal, { typing }) -> [{ handle, name }]; who on this network matches, to choose a mention from
//   typeahead                                       -> true when `people` with `typing` is cheap enough to ask
//                                                      as one types
//   mentions                                        -> { fits(handle), example }: which handles are written for this network
//                                                      (a new post to several accounts swaps the others); none: all fit
//   can                                             -> { bookmark, images }: what the API offers beyond the basics
//   visibilities(account)                           -> who can see a new post, of public, unlisted, private, direct
//   undo(account, sent, renew)                      -> void
//   valid(account, origin)                          -> true when the saved addresses are sound
//   prepare(found)                                  -> { endpoints, client } for the authorization request
//   complete({ endpoints, origin, profile, tokenEndpoint, code, code_verifier }) -> account to save
//   forget(account)                                 -> void; ends what the integration itself keeps for an
//                                                      account that is being removed (optional)
//   photo(account, signal)                          -> the photo's address now, or undefined
//
// and the parts that need no account, each optional:
//
//   detects(found)  -> true (a promise of it) when the server named at sign-in speaks this API; `found` is
//                      what discovery read. Only the Fediverse's sign-in asks; atproto signs in through
//                      its own flow (see signin.js).
//   claims(href)    -> true when a shared link belongs to this integration by its address alone. The
//                      registry order decides ties, so a catch-all (`catchAll`) goes last.
//   handleLink(text) -> the profile link of a handle typed in this network's own form, or null. (A
//                      `@name@server` handle needs no backend: WebFinger turns it into a link.)
//   preview(href)   -> target; reads a claimed link with no account, for the preview before sign-in and
//                      for asking a link what it is called
//   viewOnly        -> true when it has no account side: its links are only previewed, signed in or not
//   discover(href)  -> target or null; reads a page nobody claimed by address, for what it says about
//                      itself (a blog post that names its record on this network)
//
// A target has `id`, `link` (the page to read it on, else the id), `outbox` (where the author's posts are listed, or null), `author`, `mention`, `isActor`, `handle`, `name`, `excerpt` and `date`, plus
// fields only its own backend reads.
//
// Order matters twice: an address is claimed by the first backend that claims it (ActivityPub claims any
// HTTPS link, so it is last of those that do), and a server is detected by the first that detects it
// (a WordPress site with a Mastodon API plugin answers both, and ActivityPub must win).
const BACKENDS = [atproto, nostr, activitypub, mastodon];

/** The backend an account signed in with, or undefined when the saved account has no known type. */
export const backendFor = (account) => BACKENDS.find((backend) => backend.type === account?.type);

/** The network an account is on, or undefined when the saved account has no known type. */
export const networkOf = (account) => backendFor(account)?.network;

/** The network an address belongs to by itself, or undefined when only the catch-all would take it. */
export const addressNetwork = (href) =>
  BACKENDS.find((backend) => !backend.catchAll && backend.claims?.(href))?.network;

/** True when a link can only be looked at, whichever accounts are connected. */
export const viewOnlyLink = (href) =>
  BACKENDS.some((backend) => backend.viewOnly && backend.claims(href));

/** True when the account's API offers `feature` ("bookmark" or "images"). */
export const can = (account, feature) => backendFor(account)?.can?.[feature] === true;

/** Ends whatever a backend keeps for each account. Best effort: removing goes ahead if it can't. */
export async function forgetAccounts(accounts) {
  const ended = Promise.allSettled(
    accounts.map(async (account) => backendFor(account)?.forget?.(account)),
  );
  // A server that doesn't answer mustn't hold up removing.
  await Promise.race([ended, new Promise((resolve) => setTimeout(resolve, 5000))]);
}

/** The profile link a typed handle stands for, when a backend knows its form. */
export function handleLink(text) {
  for (const backend of BACKENDS) {
    const link = backend.handleLink?.(text);
    if (link) return link;
  }
  return null;
}

/**
 * Reads a shared link with no account, through the backend that claims it. A link that backend can't
 * read may still be a web page that names its record on another network (a blog post published to
 * atproto too), so each backend's `discover` is asked; the claimant's own failure is reported if none knows it.
 */
export async function previewLink(href) {
  const reader = BACKENDS.find((backend) => backend.preview && backend.claims?.(href));
  if (!reader) throw linkNotFound(href, "No integration reads this kind of link.");
  try {
    return await reader.preview(href);
  } catch (failure) {
    for (const backend of BACKENDS) {
      if (backend === reader || !backend.discover) continue;
      const found = await backend.discover(href).catch(() => null);
      if (found) return found;
    }
    throw failure;
  }
}

/**
 * What identifies a finished action: account, target and kind. Following goes to the author, so it
 * is keyed by the author, not the post.
 */
export function activityKey(actorId, object, action) {
  return `${actorId} ${action === "follow" ? object.author : object.id} ${action}`;
}
