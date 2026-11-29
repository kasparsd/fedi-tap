// What goes into the composer, apart from the page: the images, the language and a link added to the text.

export const MAX_IMAGES = 4;
export const LANGUAGE_KEY = "feditap.language";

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

/** The saved choice, else the first of the person's languages that is offered, else none. */
export function startingLanguage(saved, preferred) {
  // "Not set" is a choice too, and is remembered; only a missing or unknown value falls back.
  if (saved === "" || knownLanguage(saved)) return saved;
  for (const tag of preferred ?? []) {
    const code = String(tag).toLowerCase().split("-")[0];
    if (knownLanguage(code)) return code;
  }
  return "";
}

/**
 * `text` with `link` added as plain text on a line of its own: a draft that is empty becomes the link,
 * anything written stays above it. The link is only words in the post, never a reference.
 */
export function withLink(text, link) {
  const written = text.trimEnd();
  return written ? `${written}\n\n${link}\n\n` : `${link}\n\n`;
}

// Who can see a new post, in the words of the Mastodon API. A reply never uses these: it keeps the reach of the
// post it answers.
export const VISIBILITIES = [
  {
    value: "public",
    label: "Public",
    note: "Anyone can see it, and it appears in public timelines.",
  },
  {
    value: "unlisted",
    label: "Unlisted",
    note: "Anyone can see it, but it stays out of public timelines.",
  },
  { value: "private", label: "Followers only", note: "Only your followers can see it." },
  {
    value: "direct",
    label: "Mentioned people only",
    note: "Only the people you mention can see it.",
  },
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
 * What a new post starts as: the account's own setting when this API offers it, else `fallback`, else
 * the first choice. `allowed` is what the API can send.
 */
export function startingVisibility(saved, allowed, fallback) {
  if (allowed.includes(saved)) return saved;
  return allowed.includes(fallback) ? fallback : allowed[0];
}

const segmenter =
  typeof Intl !== "undefined" && Intl.Segmenter
    ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
    : null;

/**
 * How many characters a post counts as, the way Mastodon counts: a link is a fixed length whatever its
 * own, a mention is only the user name (not the server), and the rest is grapheme clusters, so a letter
 * built from a base and a combining accent, or an emoji of several code points, is one. `text` is the
 * whole post as the server will see it, a reply's opening mention included.
 */
export function countCharacters(text, urlLength = 23) {
  const flat = text
    .trim()
    .replace(/https?:\/\/[^\s]+/giu, "x".repeat(urlLength))
    .replace(/(^|[^\w/@])@([\w.-]+)(?:@[\w.-]+\.[\w-]+)?/gu, "$1@$2");
  // Without a segmenter (older browsers) code points stand in for them.
  return segmenter ? [...segmenter.segment(flat)].length : Array.from(flat).length;
}

const megabytes = (bytes) => `${Number((bytes / 1048576).toFixed(1))} MB`;

/** Why a picked image can't be used with this server's limits, or "" when it can (or none are known). */
export function imageProblem(file, limits) {
  if (limits?.imageBytes && file.size > limits.imageBytes) {
    return `${file.name} is ${megabytes(file.size)}; your server takes images up to ${megabytes(limits.imageBytes)}.`;
  }
  if (limits?.mimeTypes && file.type && !limits.mimeTypes.includes(file.type)) {
    const kind = file.type.split("/")[1]?.toUpperCase() ?? file.type;
    return `${file.name} is a ${kind} image, which your server doesn’t take.`;
  }
  return "";
}

/** Whether a picked file can be attached: images only. */
export const isImage = (file) => file?.type?.startsWith("image/") === true;
