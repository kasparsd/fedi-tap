import { advertisesActivityPubApi } from "../discovery.js";
import { homeEndpoint, httpsUrl } from "../url.js";
import { composeNote, listOutbox, resolveTarget, sendActivity, undoActivity } from "./activity.js";
import { hasClientApi } from "./discovery.js";
import { previewLinked } from "./page.js";
import { complete, photo, prepare } from "./signin.js";

/** The ActivityPub client-to-server backend (WordPress and servers with the ActivityPub API). */
export const activitypub = {
  type: "activitypub",
  network: "the Fediverse",
  /** The profile advertises the API, or a server named alone says in its OAuth metadata that it has it. */
  detects: async ({ actor, id, serverOnly }) =>
    hasClientApi(actor) || (Boolean(serverOnly) && (await advertisesActivityPubApi(id.origin))),
  /** Any HTTPS link: ActivityPub objects live at their own server's addresses. Register after the others. */
  claims: (href) => httpsUrl(href) !== null,
  catchAll: true,
  preview: previewLinked,
  resolve: resolveTarget,
  outbox: listOutbox,
  act: sendActivity,
  compose: composeNote,
  undo: undoActivity,
  /** No bookmarks (private, never federated) and no media upload in this API. */
  can: { bookmark: false, images: false },
  /** Who can see a new post: a post to followers needs the followers' address, which the actor gives. */
  visibilities: (account) => (account?.followers ? ["public", "unlisted", "private"] : ["public"]),
  /** True when the saved account's addresses are all on its own origin. */
  valid: (account, origin) =>
    [account.token_endpoint, account.proxy, account.outbox].every((url) =>
      homeEndpoint(url, origin),
    ),
  prepare,
  complete,
  photo,
};
