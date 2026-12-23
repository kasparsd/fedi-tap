import { readJson } from "../http.js";
import { requestSignal } from "../signal.js";
import { httpsUrl } from "../url.js";

/**
 * Asks whether a Mastodon-compatible API answers on this origin. Anything but a clear yes is a no:
 * the probe is small, time-limited and must stay on the same origin.
 */
export async function probeInstance(origin) {
  try {
    const response = await fetch(new URL("/api/v1/instance", origin), {
      headers: { Accept: "application/json" },
      credentials: "omit",
      cache: "no-store",
      signal: requestSignal(),
    });
    if (!response.ok || httpsUrl(response.url)?.origin !== origin) return null;
    const instance = await readJson(response, 500000);
    return typeof instance?.version === "string"
      ? { version: instance.version.slice(0, 100) }
      : null;
  } catch {
    return null;
  }
}

const whole = (value, max) =>
  Number.isInteger(value) && value > 0 && value <= max ? value : undefined;

/**
 * What a server limits in a post, from its instance record (Mastodon, GoToSocial, Pleroma and Akkoma
 * all publish some of it): characters, the length a link counts as, images, the size of one and which
 * kinds. Only what the server states is kept, and undefined when it states nothing usable.
 */
export function limitsFrom(instance) {
  const statuses = instance?.configuration?.statuses;
  const media = instance?.configuration?.media_attachments;
  const kinds = Array.isArray(media?.supported_mime_types)
    ? media.supported_mime_types
        .filter((type) => typeof type === "string" && /^image\/[\w.+-]+$/u.test(type))
        .slice(0, 50)
    : [];
  const limits = {
    characters: whole(statuses?.max_characters ?? instance?.max_toot_chars, 100000),
    urlLength: whole(statuses?.characters_reserved_per_url, 1000),
    images: whole(statuses?.max_media_attachments ?? instance?.max_media_attachments, 20),
    imageBytes: whole(media?.image_size_limit, 1e9),
    ...(kinds.length && { mimeTypes: kinds }),
  };
  const known = Object.fromEntries(
    Object.entries(limits).filter(([, value]) => value !== undefined),
  );
  return Object.keys(known).length ? known : undefined;
}

/**
 * Reads a server's limits from its public instance record (v2, then v1). It never fails: a server that
 * states none, or doesn't answer, gives undefined and the page simply doesn't count.
 */
export async function readLimits(origin, signal = AbortSignal.timeout(10000)) {
  for (const path of ["/api/v2/instance", "/api/v1/instance"]) {
    try {
      const response = await fetch(new URL(path, origin), {
        headers: { Accept: "application/json" },
        credentials: "omit",
        cache: "no-store",
        signal,
      });
      if (!response.ok || httpsUrl(response.url)?.origin !== origin) continue;
      const limits = limitsFrom(await readJson(response, 500000));
      if (limits) return limits;
    } catch {
      // The next record, or none.
    }
  }
  return undefined;
}
