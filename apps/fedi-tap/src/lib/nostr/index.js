import { handleLink, parseNostrLink } from "./link.js";
import { previewNostrLink } from "./read.js";

/**
 * Nostr, read only: it has no accounts yet, so it claims links and previews them from relays.
 */
export const nostr = {
  type: "nostr",
  network: "Nostr",
  /** `nostr:` links, bare NIP-19 codes and the pages of web clients. */
  claims: (href) => parseNostrLink(href) !== null,
  preview: previewNostrLink,
  handleLink,
  viewOnly: true,
};
