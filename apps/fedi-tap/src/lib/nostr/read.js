import { npubEncode } from "nostr-tools/nip19";
import { Problem } from "../problem.js";
import { cleanText, shortDate } from "../text.js";
import { parseNostrLink } from "./link.js";
import { newest } from "./relays.js";

// Large public relays, asked besides the link's own hints. `purplepag.es` keeps profiles and relay lists.
const RELAYS = ["wss://relay.damus.io", "wss://nos.lol", "wss://relay.primal.net"];
const DIRECTORY = "wss://purplepag.es";

const PROFILE = 0;
const RELAY_LIST = 10002;
const ARTICLE = 30023;
/** The kinds shown as a post: note, picture, video, comment and long-form article. */
const POSTS = new Set([1, 20, 21, 22, 1111, ARTICLE]);

export const VIEW_ONLY_NOTICE =
  "FediTap can show Nostr posts and profiles, but can’t like, reply or follow on Nostr yet.";

const unique = (values) => [...new Set(values)];

/** The relays an author says they publish to (NIP-65). */
async function writeRelays(author, hinted) {
  const { event } = await newest(unique([...hinted, DIRECTORY, ...RELAYS]), {
    authors: [author],
    kinds: [RELAY_LIST],
  });
  return (event?.tags ?? [])
    .filter(([name, url, marker]) => name === "r" && url?.startsWith("wss://") && marker !== "read")
    .map(([, url]) => url)
    .slice(0, 4);
}

/** Looks on the hinted and usual relays, then on the author's own when those don't have it. */
async function find(filter, hinted, author, extra = []) {
  const first = unique([...hinted, ...extra, ...RELAYS]);
  const found = await newest(first, filter);
  if (found.event || !author) return found;
  const own = (await writeRelays(author, hinted)).filter((relay) => !first.includes(relay));
  if (!own.length) return found;
  const again = await newest(own, filter);
  return { event: again.event, answered: found.answered || again.answered };
}

/** `npub1abcdefg…wxyz`: a name can be anything its owner likes, so the key is what is shown with it. */
function shortKey(pubkey) {
  const npub = npubEncode(pubkey);
  return `${npub.slice(0, 12)}…${npub.slice(-4)}`;
}

/** The name and description an account published (kind 0), both possibly empty. */
function profileOf(event) {
  let data = null;
  try {
    data = JSON.parse(event?.content ?? "null");
  } catch {
    // An unreadable profile is an account with no name.
  }
  const text = (value, limit) => cleanText(typeof value === "string" ? value : "", limit);
  return {
    name: text(data?.display_name, 100) || text(data?.name, 100),
    about: text(data?.about, 600),
  };
}

const tagOf = (event, name) => event.tags.find(([tag]) => tag === name)?.[1] ?? "";

/** What a post says, with the long codes of the accounts and posts it mentions cut short. */
function excerptOf(event) {
  const said =
    event.kind === ARTICLE
      ? [tagOf(event, "title"), tagOf(event, "summary") || event.content].filter(Boolean).join("\n")
      : event.content || tagOf(event, "title");
  return cleanText(
    said.replace(/nostr:((?:npub|nprofile|note|nevent|naddr)1[a-z0-9]{8})[a-z0-9]+/gu, "$1…"),
    600,
  );
}

function missing(what, answered) {
  return answered
    ? new Problem(`Couldn’t find this ${what}`, "No relay that was asked has it.", {
        steps: "It may be deleted, or kept only on relays the link doesn’t name.",
      })
    : new Problem("Couldn’t open this link", "No Nostr relay could be reached.", {
        steps: "Check your connection and try again.",
      });
}

/** Reads an account or post from relays, with no account, as a target the page can show. */
export async function previewNostrLink(href) {
  const link = parseNostrLink(href);
  if (!link) throw new Problem("Not a Nostr link", "It isn’t a Nostr account or post.");

  let post = null;
  if (!link.pubkey) {
    const filter = link.id
      ? { ids: [link.id] }
      : { authors: [link.author], kinds: [link.kind], "#d": [link.identifier] };
    const found = await find(filter, link.relays, link.author);
    post = found.event;
    if (!post) throw missing("post", found.answered);
    if (!POSTS.has(post.kind)) {
      throw new Problem("This isn’t a post or profile", "It is another kind of Nostr event.", {
        detail: `Kind: ${post.kind}`,
      });
    }
  }

  const author = post?.pubkey ?? link.pubkey;
  const profile = await find(
    { authors: [author], kinds: [PROFILE] },
    link.relays,
    // A post shows even when its author's profile is nowhere to be found: no second search for that.
    post ? null : author,
    [DIRECTORY],
  );
  // An account is shown only when some relay knows of it.
  if (!post && !profile.event) throw missing("account", profile.answered);
  const { name, about } = profileOf(profile.event);
  const handle = shortKey(author);
  return {
    id: `nostr:${link.code}`,
    link: `https://njump.me/${link.code}`,
    outbox: null,
    author,
    mention: "",
    isActor: !post,
    handle,
    name: name || handle,
    excerpt: post ? excerptOf(post) : about,
    date: post ? shortDate(post.created_at * 1000) : "",
    visibility: "public",
    // Nothing can be done with it yet, so the page offers no buttons.
    viewOnly: true,
    notice: VIEW_ONLY_NOTICE,
  };
}
