import { httpsUrl } from "./url.js";

// What goes into the composer, apart from the page: the starting text, the images and the language.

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
  if (knownLanguage(saved)) return saved;
  for (const tag of preferred ?? []) {
    const code = String(tag).toLowerCase().split("-")[0];
    if (knownLanguage(code)) return code;
  }
  return "";
}

/**
 * The text a new post starts with, from what the link field holds. An opened post or profile
 * mentions its author (who is then notified) and a post adds its link; any other link stays as typed;
 * an empty or unusable field starts an empty post.
 */
export function startingText({ resolved, resolvedFor, value }) {
  const typed = value.trim();
  const link = httpsUrl(typed)?.href;
  if (resolved && link && resolvedFor === typed) {
    const mention = resolved.author ? resolved.mention : "";
    const parts = [mention, resolved.isActor ? "" : link].filter(Boolean);
    return parts.length ? `${parts.join(" ")}\n\n` : "";
  }
  return link ? `${link}\n\n` : "";
}

/** Whether a picked file can be attached: images only. */
export const isImage = (file) => file?.type?.startsWith("image/") === true;
