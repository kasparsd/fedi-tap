// How the saved accounts are told apart: each one's colour, initials and photo. They are listed in the
// order they were connected; none is "current".

import { httpsUrl } from "./url.js";

/** The number of avatar fills in app.css (.c0 to .c7), handed out in order. */
export const COLOURS = 8;

/** The least-used colour among the saved accounts, the earliest one when several are. */
export function freeColour(accounts) {
  const used = Array(COLOURS).fill(0);
  for (const { colour } of Object.values(accounts)) {
    if (colour in used) used[colour] += 1;
  }
  return used.indexOf(Math.min(...used));
}

/**
 * An account's handle in two parts, for the username over the host. `user@host` is split at its "@";
 * a handle of the dotted kind (`alice.bsky.social`) at its first dot, unless that leaves only one name
 * (`example.com` is all username).
 */
export function handleParts(handle) {
  const at = handle.lastIndexOf("@");
  if (at >= 0) return { user: handle.slice(0, at), host: handle.slice(at + 1) };
  const dot = handle.indexOf(".");
  return handle.indexOf(".", dot + 1) < 0 || dot < 0
    ? { user: handle, host: "" }
    : { user: handle.slice(0, dot), host: handle.slice(dot + 1) };
}

const segmenter = new Intl.Segmenter();
/** The letters and digits of a text, as whole characters. */
const characters = (text) =>
  Array.from(segmenter.segment(text), (part) => part.segment).filter((part) =>
    /[\p{L}\p{N}]/u.test(part),
  );
// Uppercase only when it stays the same length ("ß" would become "SS").
const capital = (part) => (part.toUpperCase().length === part.length ? part.toUpperCase() : part);

/**
 * The letters for each handle's circle: the first letter of the username. Handles that would look
 * alike get a second one, from the host first and then from the username.
 */
export function initials(handles) {
  const options = handles.map((handle) => {
    const { user, host } = handleParts(handle);
    const [u1 = "?", u2 = ""] = characters(user);
    const [h1 = "", h2 = ""] = characters(host);
    const first = capital(u1);
    return [first, first + capital(h1), first + u2, first + capital(h2)];
  });
  const level = handles.map(() => 0);
  for (let step = 1; step < 4; step++) {
    const labels = options.map((option, index) => option[level[index]]);
    labels.forEach((label, index) => {
      if (labels.indexOf(label) !== labels.lastIndexOf(label)) level[index] = step;
    });
  }
  return options.map((option, index) => option[level[index]]);
}

/**
 * The HTTPS address of a profile image: a string, an ActivityStreams Image or Link, or a list of
 * those. Mastodon's "missing.png" placeholder counts as no photo.
 */
export function photoUrl(value) {
  const first = Array.isArray(value) ? value[0] : value;
  const link = first?.url ?? first?.href ?? first;
  const inner = Array.isArray(link) ? link[0] : link;
  const url = httpsUrl(inner?.href ?? inner);
  return url && !url.pathname.endsWith("/missing.png") ? url.href : undefined;
}
