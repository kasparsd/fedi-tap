/** A parsed URL only when it is plain HTTPS without credentials. */
export function httpsUrl(value) {
  if (typeof value !== "string" || !value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password ? url : null;
  } catch {
    return null;
  }
}

/** The link schemes the browser can hand to the app; `public/manifest.webmanifest` lists them too. */
export const LINK_SCHEMES = ["web+activitypub", "web+follow", "web+reply", "web+share"];

/**
 * A `web+` link to its scheme and HTTPS address. The address follows the scheme without its
 * `https://` (`web+follow:example.social/@alice`), though a link that keeps it is read too.
 */
export function protocolLink(value) {
  const match = /^(web\+[a-z]+):(?:(?:https:)?\/\/)?(.+)$/iu.exec(value ?? "");
  const scheme = match?.[1].toLowerCase();
  if (!LINK_SCHEMES.includes(scheme) || /^http:/iu.test(match[2])) return null;
  const url = httpsUrl(`https://${match[2]}`);
  return url && { scheme, url };
}

/**
 * The link a share arrived with: `url` when it is HTTPS or a `web+` link, else the first HTTPS link
 * inside `text` (Android apps often put the link there, with words around it).
 */
export function sharedLink(params) {
  const inText = /https:\/\/\S+/u.exec(params.get("text") ?? "")?.[0];
  const url = params.get("url");
  return httpsUrl(url) ?? protocolLink(url)?.url ?? httpsUrl(inText);
}

/** An HTTPS URL that lives on the account's own origin and has no fragment. */
export function homeEndpoint(value, origin) {
  const url = httpsUrl(value);
  return url && url.origin === origin && !url.hash ? url : null;
}

/** `@user@host` (or `acct:user@host`) to its handle and HTTPS origin. */
export function parseHandle(value) {
  if (typeof value !== "string") return null;
  const match = /^(?:acct:)?@?([^@\s/?#]+)@([^@\s/?#:\\]+)$/u.exec(value);
  if (!match) return null;
  const domain = httpsUrl(`https://${match[2]}`);
  if (!domain) return null;
  return { handle: `${match[1]}@${domain.hostname}`, origin: domain.origin };
}

/**
 * The HTTPS origin of a server named by itself: a bare domain (`mastodon.social`) or a link to its
 * front page. Anything with a user or a path is not one.
 */
export function instanceOrigin(value) {
  if (typeof value !== "string") return null;
  const text = value.trim();
  const named = /^https:\/\//iu.test(text)
    ? text
    : /^[^@\s/?#:\\]+\.[^@\s/?#:\\]+$/u.test(text)
      ? `https://${text}`
      : "";
  const url = httpsUrl(named);
  return url && url.pathname === "/" && !url.search && !url.hash ? url.origin : null;
}
