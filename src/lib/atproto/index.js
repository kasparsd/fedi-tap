import { parseAtLink } from "./link.js";
import { previewAtLink } from "./read.js";

/**
 * The atproto backend (Bluesky and other servers speaking atproto). Read-only so far: it claims the
 * profile and post links of Bluesky's web client and `at://` addresses, and reads them from the public AppView.
 * Signing in, acting and posting are in docs/plans/atproto.md; with no `detects` yet, no server is
 * signed in to through it, so no saved account has this type.
 */
export const atproto = {
  type: "atproto",
  claims: (href) => parseAtLink(href) !== null,
  preview: previewAtLink,
};
