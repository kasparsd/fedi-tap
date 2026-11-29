import { homeEndpoint } from "../url.js";
import { act, compose, resolve, undo } from "./actions.js";
import { complete, photo, preferences, prepare } from "./signin.js";

/** The Mastodon API backend (Mastodon, GoToSocial, Pleroma, Akkoma and similar). */
export const mastodon = {
  type: "mastodon",
  resolve,
  act,
  compose,
  undo,
  /** What this API offers beyond like, repost, reply and follow. */
  can: { bookmark: true, images: true },
  /** Who can see a new post: everything the API sends. */
  visibilities: () => ["public", "unlisted", "private", "direct"],
  /** What a new post starts as when the account hasn't said: not the widest. */
  defaultVisibility: "unlisted",
  /** True when the saved account's addresses are all on its own origin. */
  valid: (account, origin) =>
    account.api === origin && Boolean(homeEndpoint(account.token_endpoint, origin)),
  prepare,
  complete,
  photo,
  preferences,
};
