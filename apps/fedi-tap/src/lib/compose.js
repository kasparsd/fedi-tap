// What goes into the composer, apart from the page: the images, the language and a link added to the text.

export const MAX_IMAGES = 4;

/** An exact handle in the draft, not part of an email, URL, or a longer handle. */
export function hasMention(text, handle) {
  if (!handle) return false;
  const literal = handle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(
    `(?:^|[^\\p{L}\\p{N}_/@])${literal}(?![\\p{L}\\p{N}_@-]|\\.[\\p{L}\\p{N}])`,
    "iu",
  ).test(text.replace(/https?:\/\/[^\s]+/giu, " "));
}

/** The toggle owns just a leading handle and its single separating space. */
export function leadsWithMention(text, handle) {
  return Boolean(
    handle &&
      text.slice(0, handle.length).toLowerCase() === handle.toLowerCase() &&
      (text.length === handle.length || /^\s/.test(text.slice(handle.length))),
  );
}

export function toggleMention(text, handle) {
  if (!leadsWithMention(text, handle)) return `${handle} ${text}`;
  return text.slice(handle.length + (text[handle.length] === " " ? 1 : 0));
}

// ISO 639-1 codes, which Mastodon's `language` and the `contentMap` of a note both take.
const LANGUAGES = [
  ..."ar bg ca cs cy da de el en eo es et eu fa fi fr ga gl he hi hr hu id is it ja ko lt lv nl no pl pt ro ru sk sl sr sv th tr uk vi zh".split(
    " ",
  ),
];

/** True for a language the composer offers. */
export const knownLanguage = (code) => LANGUAGES.includes(code);

/** The languages, named in `locale` and sorted by name. */
export function languageOptions(locale) {
  let names = null;
  try {
    names = new Intl.DisplayNames([locale], { type: "language" });
  } catch {
    // Without display names the codes stand in for them.
  }
  const name = (code) => names?.of(code) || code;
  return LANGUAGES.map((code) => ({ code, name: name(code) })).sort((a, b) =>
    a.name.localeCompare(b.name, locale),
  );
}

/**
 * `text` with `link` added as plain text on a line of its own: a draft that is empty becomes the link,
 * anything written stays above it. The link is only words in the post, never a reference.
 */
export function withLink(text, link) {
  const written = text.trimEnd();
  return written ? `${written}\n\n${link}\n\n` : `${link}\n\n`;
}

// Who can see a post, in the words of the Mastodon API, widest first.
export const VISIBILITIES = [
  { value: "public", label: "Public" },
  { value: "unlisted", label: "Unlisted" },
  { value: "private", label: "Followers only" },
  { value: "direct", label: "Mentioned people only" },
];

const REACH_ORDER = VISIBILITIES.map((choice) => choice.value);

/**
 * The narrower of two visibilities (public, unlisted, followers only, mentioned people only), as Mastodon's
 * own composer picks for a reply: never wider than the post it answers, and never wider than the account's
 * own setting. One that is missing or unknown doesn't count.
 */
export function stricterVisibility(first, second) {
  const rank = (value) => REACH_ORDER.indexOf(value);
  return rank(first) >= rank(second) ? (first ?? second) : second;
}

/**
 * The visibility to use when `wanted` was chosen (now or for an earlier post) and `allowed` is what can be
 * sent: `wanted` itself, else the widest allowed one that is narrower, else null, as a post is never shown
 * to more people than were chosen without asking. Nothing wanted is `fallback`.
 */
export function usableVisibility(wanted, allowed, fallback) {
  const rank = REACH_ORDER.indexOf(wanted);
  if (rank < 0) return fallback;
  return REACH_ORDER.slice(rank).find((value) => allowed.includes(value)) ?? null;
}

/**
 * What a reply can be sent as: where it starts (`fallback`, already the narrower of the post's and the
 * account's setting) and, of what the API sends, whatever is no wider than the post it answers.
 */
export function replyChoices(post, fallback, allowed) {
  const rank = REACH_ORDER.indexOf(post);
  return REACH_ORDER.filter(
    (value) =>
      value === fallback ||
      (rank >= 0 && REACH_ORDER.indexOf(value) >= rank && allowed.includes(value)),
  );
}

const segmenter =
  typeof Intl !== "undefined" && Intl.Segmenter
    ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
    : null;

/**
 * How many characters a post counts as, the way Mastodon counts: a link is a fixed length whatever its
 * own, a mention is only the user name (not the server), and the rest is grapheme clusters, so a letter
 * built from a base and a combining accent, or an emoji of several code points, is one. `text` is the
 * whole post as the server will see it, including any mention added for delivery.
 */
export function countCharacters(text, urlLength = 23) {
  const flat = text
    .trim()
    .replace(/https?:\/\/[^\s]+/giu, "x".repeat(urlLength))
    .replace(/(^|[^\w/@])@([\w.-]+)(?:@[\w.-]+\.[\w-]+)?/gu, "$1@$2");
  return countGraphemes(flat);
}

/** How long a text is as a person sees it, for a server that states no limit (so has no way of counting). */
export function countGraphemes(text) {
  // Without a segmenter (older browsers) code points stand in for them.
  return segmenter ? [...segmenter.segment(text)].length : Array.from(text).length;
}

export const megabytes = (bytes) => `${Number((bytes / 1048576).toFixed(1))} MB`;

/** Whether an image is over the size the server takes, when it has said; resizing can then help. */
export const tooLarge = (file, limits) =>
  Boolean(limits?.imageBytes) && file.size > limits.imageBytes;

/**
 * Why a picked image can't be used with this server's limits at all, or "" when it can (or none are
 * known). One that is only too large is kept, to be resized.
 */
export function kindProblem(file, limits) {
  if (limits?.mimeTypes && file.type && !limits.mimeTypes.includes(file.type)) {
    const kind = file.type.split("/")[1]?.toUpperCase() ?? file.type;
    return `${file.name} is a ${kind} image, which your server doesn’t take.`;
  }
  return "";
}

/** Whether a picked file can be attached: images only. */
export const isImage = (file) => file?.type?.startsWith("image/") === true;

/**
 * The images a paste should attach: those on the clipboard, unless words came with them. Word processors
 * put a picture of the copied text beside it, and there the words are what is meant. A copied file may
 * come with its own name as text, which doesn't count.
 */
export function pastedImages(clipboard) {
  const files = [...(clipboard?.files ?? [])];
  const names = files.map((file) => file.name);
  const words = (clipboard?.getData("text/plain") ?? "")
    .split(/[\r\n]+/)
    .map((line) => line.trim());
  return words.every((line) => !line || names.includes(line)) ? files.filter(isImage) : [];
}

// An "@name" that ends at the caret: at the start or after a space or bracket, so an email address isn't one.
// A Fediverse handle may go on with its server.
const TYPED_MENTION = /(?<=^|[\s([{"'“‘])@([\p{L}\p{N}_][\p{L}\p{N}_.-]+(?:@[\p{L}\p{N}.-]*)?)$/u;

/** The mention being typed at `caret`, as `{ query, start, end }`, or null when there is none. */
export function mentionAt(text, caret) {
  // Inside a word, the person is editing it rather than typing it.
  if (/^[\p{L}\p{N}_]/u.test(text.slice(caret))) return null;
  const found = TYPED_MENTION.exec(text.slice(0, caret));
  return found && { query: found[1], start: found.index, end: caret };
}

/** `text` with the mention being typed replaced by `handle` and a space: `{ text, caret }`. */
export function applyMention(text, { start, end }, handle) {
  const rest = text.slice(end).replace(/^ /, "");
  return { text: `${text.slice(0, start)}${handle} ${rest}`, caret: start + handle.length + 1 };
}
