// Safari extension (1.1) state logic shared by the toolbar icon and the popup. Passive detection looks only
// at the page itself and never asks the person's server; asking happens when the popup opens.

/** @typedef {import('../model/world.svelte.js').World} World */

/**
 * @param {World} w
 * @returns {{ state: 'unchecked'|'checking'|'page'|'server'|'author'|'none'|'failed'|'acted', badge: string, words: string }}
 */
export function iconState(w) {
  const id = w.ui.hostTarget;
  const res = w.resolution(id);
  const t = w.target(id);
  const open = w.ui.sx.popup;
  const seen = w.sxDetect || open;
  const acted = Object.entries(w.reactions).some(([k, r]) => k.startsWith(`${id}|`) && (r.liked || r.reposted || r.bookmarked || r.follow !== "no"));
  if (w.ui.sx.checking) return { state: "checking", badge: "", words: "Checking this page" };
  if (seen && acted) return { state: "acted", badge: "✓", words: "Already acted on" };
  if (res === "failed" && seen) return { state: "failed", badge: "!", words: "Couldn’t check this page" };
  if (res === "found-on-page" && seen) return { state: "page", badge: t?.kind === "profile" || t?.kind === "remote" ? "@" : (t?.on?.length ?? 1) > 1 ? "FB" : t?.on?.[0] === "atproto" ? "B" : "F", words: `${w.foundWords(id)} found on this page` };
  if (res === "from-link" && seen) return { state: "page", badge: t?.kind === "profile" ? "@" : "B", words: `${w.foundWords(id)} found from the link` };
  if (res === "found-via-server" && open) return { state: "server", badge: "", words: "Found through your server" };
  if (res === "author-only" && seen) return { state: "author", badge: "", words: "Only the author is on the Fediverse" };
  if (res === "none" && seen) return { state: "none", badge: "", words: "Nothing to act on here" };
  return { state: "unchecked", badge: "", words: "Not checked" };
}
