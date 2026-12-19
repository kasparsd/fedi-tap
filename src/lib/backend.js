import { hasClientApi } from "./activitypub/discovery.js";
import { activitypub } from "./activitypub/index.js";
import { advertisesActivityPubApi } from "./discovery.js";
import { probeInstance } from "./mastodon/discovery.js";
import { mastodon } from "./mastodon/index.js";
import { unsupportedServer } from "./problem.js";

// A backend is the part that talks to one kind of home server. Every backend has:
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
//   composeText?(text, reply, visibility)          -> outgoing plain text for the character counter
//   can                                             -> { bookmark, images }: what the API offers beyond the basics
//   visibilities(account)                           -> who can see a new post, of public, unlisted, private, direct
//   undo(account, sent, renew)                      -> void
//   valid(account, origin)                          -> true when the saved addresses are sound
//   prepare(found)                                  -> { endpoints, client } for the authorization request
//   complete({ endpoints, origin, profile, tokenEndpoint, code, code_verifier }) -> account to save
//   photo(account, signal)                          -> the photo's address now, or undefined
//
// A target has `id`, `link` (the page to read it on, else the id), `outbox` (where the author's posts are listed, or null), `author`, `mention`, `isActor`, `handle`, `name`, `excerpt` and `date`, plus
// fields only its own backend reads.
const BACKENDS = { activitypub, mastodon };

/** The backend an account signed in with, or undefined when the saved account has no known type. */
export const backendFor = (account) => BACKENDS[account?.type];

/** True when the account's API offers `feature` ("bookmark" or "images"). */
export const can = (account, feature) => backendFor(account)?.can?.[feature] === true;

/**
 * Which kind of server holds this profile: the ActivityPub API first, then a Mastodon API. A server
 * named without an account has no actor to read, so its OAuth metadata says whether it has the API
 * (a Mastodon API answering beside it, as a WordPress plugin may, does not decide).
 */
export async function detect({ actor, id, serverOnly }) {
  if (hasClientApi(actor)) return BACKENDS.activitypub;
  if (serverOnly && (await advertisesActivityPubApi(id.origin))) return BACKENDS.activitypub;
  if (await probeInstance(id.origin)) return BACKENDS.mastodon;
  throw unsupportedServer("No ActivityPub API or Mastodon API answered.");
}

/**
 * What identifies a finished action: account, target and kind. Following goes to the author, so it
 * is keyed by the author, not the post.
 */
export function activityKey(actorId, object, action) {
  return `${actorId} ${action === "follow" ? object.author : object.id} ${action}`;
}
