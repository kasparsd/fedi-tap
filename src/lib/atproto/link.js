import { httpsUrl } from "../url.js";
import { CLIENT_HOSTS } from "./config.js";

// Profile and post pages of a web client (`CLIENT_HOSTS`) name an account by handle or DID, and a post by its record key.
const POST = "app.bsky.feed.post";

const DID = /^did:(?:plc:[a-z2-7]{24}|web:[a-z0-9.-]+)$/u;
const HANDLE = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?$/u;
const RKEY = /^[A-Za-z0-9._:~-]{1,512}$/u;

/** A handle (`alice.example.com`) or a DID, lower-cased, or null when the text is neither. */
export function atIdentifier(value) {
  const text = typeof value === "string" ? value.trim().replace(/^@/u, "") : "";
  const lower = text.toLowerCase();
  if (text.length > 253) return null;
  return DID.test(text) ? text : HANDLE.test(lower) ? lower : null;
}

/**
 * What an atproto link names: `{ actor, rkey }`, where `actor` is a handle or DID and `rkey` is set for
 * a post. It reads a web client's profile and post pages (`https://bsky.app/profile/alice.example/post/3k…`)
 * and `at://` addresses of an account or a post. Anything else, a record of another kind included, is null.
 */
export function parseAtLink(value) {
  if (typeof value !== "string") return null;
  const text = value.trim();
  if (/^at:\/\//iu.test(text)) {
    const [actor, collection, rkey, ...rest] = text.slice(5).split("/");
    const id = atIdentifier(actor);
    if (!id || rest.length) return null;
    if (collection === undefined || (collection === "" && rkey === undefined)) return { actor: id };
    return collection === POST && RKEY.test(rkey ?? "") ? { actor: id, rkey } : null;
  }
  const url = httpsUrl(text);
  if (!url || !CLIENT_HOSTS.has(url.hostname)) return null;
  const [profile, actor, post, rkey, ...rest] = url.pathname.split("/").slice(1);
  const id = atIdentifier(decodeURIComponent(actor ?? ""));
  if (profile !== "profile" || !id) return null;
  if (post === undefined || (post === "" && rkey === undefined)) return { actor: id };
  return post === "post" && RKEY.test(rkey ?? "") && rest.every((part) => part === "")
    ? { actor: id, rkey }
    : null;
}

/**
 * The profile link of a typed handle (`@alice.example.com`), or null. The "@" is required, so a bare domain
 * isn't taken for a person, and one with a second "@" is another network's.
 */
export function handleLink(value) {
  const text = typeof value === "string" ? value.trim() : "";
  if (!text.startsWith("@") || text.slice(1).includes("@")) return null;
  const actor = atIdentifier(text);
  const [host] = CLIENT_HOSTS;
  return actor && !actor.startsWith("did:") ? `https://${host}/profile/${actor}` : null;
}
