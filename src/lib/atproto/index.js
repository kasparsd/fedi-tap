import { act, compose, listOutbox, resolve, undo } from "./actions.js";
import { parseAtLink } from "./link.js";
import { previewPage } from "./page.js";
import { previewAtLink, profileOf } from "./read.js";

/**
 * The atproto backend (Bluesky and other servers speaking atproto). Signing in is its own flow
 * (`./flow.js`); the account side reads from the public AppView and writes to the account's own server
 * through the OAuth client's session. Like, repost, follow and undo are built; writing a post is not.
 */
export const atproto = {
  type: "atproto",
  /** The profile and post links of a web client, and `at://` addresses. */
  claims: (href) => parseAtLink(href) !== null,
  preview: previewAtLink,
  /** Reads a web page that names its Bluesky post, when no backend claimed it by address. */
  discover: previewPage,
  resolve,
  outbox: listOutbox,
  act,
  undo,
  compose,
  composeText: (text) => text.trim(),
  /** No bookmarks or image upload yet. */
  can: { bookmark: false, images: false },
  /** Everything on Bluesky is public. */
  visibilities: () => ["public"],
  /** An account is sound when it names its DID: its server and tokens belong to the OAuth client. */
  valid: (account) => typeof account.did === "string" && account.did.startsWith("did:"),
  /** The avatar now, from the public profile. */
  photo: async (account, signal) => (await profileOf(account.did, signal)).avatar,
  /** Bluesky has no links to act through on another server. */
  intents: async () => ({}),
};
