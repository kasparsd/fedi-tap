import { activitypub } from "./activitypub/index.js";
import { atproto } from "./atproto/index.js";
import { mastodon } from "./mastodon/index.js";
import { linkNotFound, unsupportedServer } from "./problem.js";

// A backend is one integration: everything FediTap knows about one kind of server lives in its own folder
// and is registered once in `BACKENDS` below. Nothing outside that folder and this list names a protocol.
// Every backend has `type` and the parts of the account side it supports:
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
//   can                                             -> { bookmark, images }: what the API offers beyond the basics
//   visibilities(account)                           -> who can see a new post, of public, unlisted, private, direct
//   undo(account, sent, renew)                      -> void
//   valid(account, origin)                          -> true when the saved addresses are sound
//   prepare(found)                                  -> { endpoints, client } for the authorization request
//   complete({ endpoints, origin, profile, tokenEndpoint, code, code_verifier }) -> account to save
//   photo(account, signal)                          -> the photo's address now, or undefined
//
// and the parts that need no account, each optional:
//
//   detects(found)  -> true (a promise of it) when the server named at sign-in speaks this API; `found` is
//                      what discovery read. Backends are asked in registry order, and one with no
//                      `detects` can't be signed in to yet.
//   claims(href)    -> true when a shared link belongs to this integration by its address alone. The
//                      registry order decides ties, so a catch-all goes last.
//   preview(href)   -> target; reads a claimed link with no account, for the preview before sign-in and
//                      for asking a link what it is called
//
// A target has `id`, `link` (the page to read it on, else the id), `outbox` (where the author's posts are listed, or null), `author`, `mention`, `isActor`, `handle`, `name`, `excerpt` and `date`, plus
// fields only its own backend reads.
//
// Order matters twice: an address is claimed by the first backend that claims it (ActivityPub claims any
// HTTPS link, so it is last of those that do), and a server is detected by the first that detects it
// (a WordPress site with a Mastodon API plugin answers both, and ActivityPub must win).
const BACKENDS = [atproto, activitypub, mastodon];

/** The backend an account signed in with, or undefined when the saved account has no known type. */
export const backendFor = (account) => BACKENDS.find((backend) => backend.type === account?.type);

/** True when the account's API offers `feature` ("bookmark" or "images"). */
export const can = (account, feature) => backendFor(account)?.can?.[feature] === true;

/** Which kind of server holds this profile: the first backend that recognizes it. */
export async function detect(found) {
  for (const backend of BACKENDS) {
    if (await backend.detects?.(found)) return backend;
  }
  throw unsupportedServer("No ActivityPub API or Mastodon API answered.");
}

/** Reads a shared link with no account, through the backend that claims it. */
export function previewLink(href) {
  const reader = BACKENDS.find((backend) => backend.preview && backend.claims?.(href));
  if (!reader) throw linkNotFound(href, "No integration reads this kind of link.");
  return reader.preview(href);
}

/**
 * What identifies a finished action: account, target and kind. Following goes to the author, so it
 * is keyed by the author, not the post.
 */
export function activityKey(actorId, object, action) {
  return `${actorId} ${action === "follow" ? object.author : object.id} ${action}`;
}
