import { decode } from "nostr-tools/nip19";
import { httpsUrl } from "../url.js";

// A Nostr link is a NIP-19 code (`npub1…`, `nevent1…`), bare, after `nostr:` (NIP-21) or in the path of
// a web client's page. An `nsec1…` secret key is never read.

/** The gateway a bare code or `nostr:` link is turned into, so the rest of the app has an HTTPS link. */
const GATEWAY = "https://njump.me";

const HOSTS = new Set([
  "njump.me",
  "primal.net",
  "snort.social",
  "coracle.social",
  "iris.to",
  "yakihonne.com",
  "habla.news",
]);

const CODE = /^(?:npub|nprofile|note|nevent|naddr)1[02-9ac-hj-np-z]{20,}$/u;
const HEX = /^[0-9a-f]{64}$/u;

/** At most three of a code's relay hints, and only secure ones: the link's author chose them. */
const hints = (relays) =>
  (relays ?? []).filter((relay) => relay.startsWith("wss://") && relay.length < 200).slice(0, 3);

/**
 * What a code names: `{ code, relays }` with `pubkey` for a profile, `id` (and maybe `author`) for an
 * event, or `kind`, `author` and `identifier` for an addressable one. Null for anything else.
 */
function parseCode(code) {
  if (!CODE.test(code)) return null;
  let found;
  try {
    found = decode(code);
  } catch {
    return null;
  }
  const { type, data } = found;
  if (type === "npub") return { code, pubkey: data, relays: [] };
  if (type === "note") return { code, id: data, relays: [] };
  const relays = hints(data.relays);
  if (type === "nprofile") return { code, pubkey: data.pubkey, relays };
  if (type === "nevent") {
    const author = HEX.test(data.author ?? "") ? data.author : undefined;
    return { code, id: data.id, author, relays };
  }
  const { kind, pubkey: author, identifier } = data;
  return { code, kind, author, identifier, relays };
}

/** The code of a bare or `nostr:` link, or "". */
function bareCode(value) {
  const text = typeof value === "string" ? value.trim().replace(/^nostr:/iu, "") : "";
  return CODE.test(text.toLowerCase()) ? text.toLowerCase() : "";
}

/** What a Nostr link names (see `parseCode`), or null when it isn't one. */
export function parseNostrLink(value) {
  const bare = bareCode(value);
  if (bare) return parseCode(bare);
  const url = httpsUrl(typeof value === "string" ? value.trim() : value);
  if (!url || !HOSTS.has(url.hostname.replace(/^www\./u, ""))) return null;
  for (const part of url.pathname.split("/").reverse()) {
    const found = parseCode(part);
    if (found) return found;
  }
  return null;
}

/** The HTTPS link of a bare code or `nostr:` link, or null. */
export function handleLink(value) {
  const code = bareCode(value);
  return code && parseCode(code) ? `${GATEWAY}/${code}` : null;
}
