// Account handles written in a post. A new post goes to several networks with the same words, but a handle
// names a person on one network (`@dana@social.example` on Mastodon, `@dana.bsky.social` on Bluesky), so
// an account can have its own handle in place of one that isn't its network's. Nothing here names a network:
// each backend says which handles fit it (`mentions.fits`).

// Both written forms: a name at a server (`@dana@social.example`), and names joined by dots
// (`@dana.bsky.social`). It follows a space, a bracket or the start, and isn't part of an email or a URL.
const HANDLE =
  /(^|[\s(])(@[\p{L}\p{N}_-]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+|@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+)(?![\p{L}\p{N}_@-])/gu;

/** The handles in `text`, each once and in the order written. */
export function handlesIn(text) {
  const found = [];
  for (const match of text.matchAll(HANDLE)) {
    if (!found.includes(match[2])) found.push(match[2]);
  }
  return found;
}

/** `text` with each handle in `swaps` ({ handle: replacement }) written as its replacement. */
export function applySwaps(text, swaps) {
  const pairs = Object.entries(swaps ?? {}).filter(([, replacement]) => replacement);
  if (!pairs.length) return text;
  return text.replace(HANDLE, (whole, before, handle) => {
    const swap = pairs.find(([from]) => from === handle);
    return swap ? `${before}${swap[1]}` : whole;
  });
}

/** What `applySwaps` was applied to: each replacement written as the handle it stands for again. */
export function undoSwaps(text, swaps) {
  const pairs = Object.entries(swaps ?? {}).filter(([, replacement]) => replacement);
  if (!pairs.length) return text;
  return text.replace(HANDLE, (whole, before, handle) => {
    const swap = pairs.find(([, replacement]) => replacement === handle);
    return swap ? `${before}${swap[0]}` : whole;
  });
}

/** `text` cut into pieces, each `{ text, handle }`: `handle` is true for a handle, so it can be shown apart. */
export function splitHandles(text) {
  const pieces = [];
  let at = 0;
  for (const match of text.matchAll(HANDLE)) {
    const start = match.index + match[1].length;
    if (start > at) pieces.push({ text: text.slice(at, start), handle: false });
    pieces.push({ text: match[2], handle: true });
    at = start + match[2].length;
  }
  if (at < text.length) pieces.push({ text: text.slice(at), handle: false });
  return pieces;
}
