import { homeEndpoint } from "../url.js";
import { act, compose, listOutbox, people, resolve, statusText, undo } from "./actions.js";
import { probeInstance } from "./discovery.js";
import { complete, photo, preferences, prepare } from "./signin.js";

/** The Mastodon API backend (Mastodon, GoToSocial, Pleroma, Akkoma and similar). */
export const mastodon = {
  type: "mastodon",
  network: "the Fediverse",
  /** The server's `/api/v1/instance` answers with JSON that has a version. */
  detects: ({ id }) => probeInstance(id.origin),
  resolve,
  outbox: listOutbox,
  act,
  compose,
  composeText: statusText,
  undo,
  people,
  /** Suggestions while typing ask only what the server already knows. */
  typeahead: true,
  /** What this API offers beyond like, repost, reply and follow. */
  can: { bookmark: true, images: true },
  /** A handle here names a server after a second `@`; one with only dots is Bluesky's. */
  mentions: { fits: (handle) => handle.slice(1).includes("@"), example: "@name@server.example" },
  /** Who can see a new post: everything the API sends. */
  visibilities: () => ["public", "unlisted", "private", "direct"],
  /** True when the saved account's addresses are all on its own origin. */
  valid: (account, origin) =>
    account.api === origin && Boolean(homeEndpoint(account.token_endpoint, origin)),
  prepare,
  complete,
  photo,
  preferences,
};
