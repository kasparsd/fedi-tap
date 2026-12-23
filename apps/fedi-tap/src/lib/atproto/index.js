import { act, compose, listOutbox, resolve, undo } from "./actions.js";
import { handleLink, parseAtLink } from "./link.js";
import { previewPage } from "./page.js";
import { previewAtLink, profileOf, searchPeople } from "./read.js";
import { forget } from "./session.js";
import { countPost } from "./text.js";

/**
 * The atproto backend (Bluesky and other servers speaking atproto). Signing in is its own flow
 * (`./flow.js`); the account side reads from the public AppView and writes to the account's own server
 * through the OAuth client's session. Like, repost, follow, undo, posts and replies (with links, mentions, tags and images) are built.
 */
export const atproto = {
  type: "atproto",
  network: "Bluesky",
  /** The profile and post links of a web client, and `at://` addresses. */
  claims: (href) => parseAtLink(href) !== null,
  preview: previewAtLink,
  handleLink,
  /** Reads a web page that names its Bluesky post, when no backend claimed it by address. */
  discover: previewPage,
  resolve,
  outbox: listOutbox,
  act,
  undo,
  forget,
  compose,
  composeText: (text) => text.trim(),
  /** Counted as Bluesky counts: graphemes, with a link as long as it is written. */
  count: countPost,
  /** A handle here is names joined by dots; one that names a server after a second `@` is the Fediverse's. */
  mentions: { fits: (handle) => !handle.slice(1).includes("@"), example: "@name.bsky.social" },
  /** Anyone can be searched for on the public AppView. */
  people: (_account, q, _renew, signal) => searchPeople(q, signal),
  /** Its search is made for a query per keystroke, so people are suggested while a handle is typed. */
  typeahead: true,
  /** Images go up as blobs; there are no bookmarks yet. */
  can: { bookmark: false, images: true },
  /** Everything on Bluesky is public. */
  visibilities: () => ["public"],
  /** An account is sound when it names its DID: its server and tokens belong to the OAuth client. */
  valid: (account) => typeof account.did === "string" && account.did.startsWith("did:"),
  /** The avatar now, from the public profile. */
  photo: async (account, signal) => (await profileOf(account.did, signal)).avatar,
  /** Bluesky has no links to act through on another server. */
  intents: async () => ({}),
};
