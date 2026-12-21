import { MAX_RESPONSE } from "../constants.js";
import { readJson } from "../http.js";
import { networkProblem, Problem } from "../problem.js";
import { requestSignal } from "../signal.js";
import { cleanText, shortDate } from "../text.js";
import { httpsUrl } from "../url.js";
import { APPVIEW } from "./config.js";
import { atIdentifier, parseAtLink } from "./link.js";

const POST = "app.bsky.feed.post";

async function query(method, params, signal) {
  const url = new URL(`/xrpc/${method}`, APPVIEW);
  for (const [name, value] of Object.entries(params)) url.searchParams.set(name, value);
  let response;
  try {
    response = await fetch(url, {
      headers: { Accept: "application/json" },
      credentials: "omit",
      cache: "no-store",
      redirect: "error",
      signal: signal ?? requestSignal(),
    });
  } catch (error) {
    throw networkProblem(error);
  }
  if (response.status === 400 || response.status === 404) {
    throw new Problem("Couldn’t find this link", "No account or post answered to it.", {
      detail: `HTTP ${response.status}`,
    });
  }
  if (!response.ok) {
    throw new Problem("Couldn’t open this link", "Bluesky couldn’t load it.", {
      steps: "Try again in a moment.",
      detail: `HTTP ${response.status}`,
    });
  }
  const body = await readJson(response, MAX_RESPONSE);
  if (!body || typeof body !== "object") {
    throw new Problem("Couldn’t open this link", "Bluesky’s answer wasn’t readable.");
  }
  return body;
}

/** The public view of an account, by handle or DID. */
export const profileOf = (actor, signal) => query("app.bsky.actor.getProfile", { actor }, signal);

/** People whose handle starts with `q`, for choosing who a mention is on this network. */
export async function searchPeople(q, signal) {
  const found = await query("app.bsky.actor.searchActorsTypeahead", { q, limit: "8" }, signal);
  const actors = Array.isArray(found.actors) ? found.actors : [];
  return actors
    .map((actor) => ({
      handle: atIdentifier(actor?.handle),
      name: typeof actor?.displayName === "string" ? actor.displayName.slice(0, 100) : "",
    }))
    .filter((person) => person.handle && person.handle !== "handle.invalid")
    .map((person) => ({ handle: `@${person.handle}`, name: person.name }));
}

const text = (value, limit) => cleanText(typeof value === "string" ? value : "", limit);

/** The account a profile view describes, with its handle and DID checked. */
function accountOf(profile) {
  const did = atIdentifier(profile?.did);
  // "handle.invalid" is what the AppView says when the handle no longer points at the DID.
  if (!did?.startsWith("did:")) {
    throw new Problem("Couldn’t open this link", "Bluesky returned no account.");
  }
  const named = atIdentifier(profile?.handle);
  const handle = named === "handle.invalid" ? null : named;
  const name = text(profile.displayName, 100);
  const shown = handle ? `@${handle}` : did;
  return {
    did,
    handle: shown,
    mention: handle ? `@${handle}` : "",
    name: name || shown,
    page: new URL(`https://bsky.app/profile/${handle ?? did}`),
  };
}

/** What a post says: its text, else the title of the link it shares. */
export const postText = (record, limit) =>
  text(record?.text, limit) || text(record?.embed?.external?.title, limit);

/** A thread's root as `{ uri, cid }`, or null when the record names none (or something malformed). */
const rootOf = (root) =>
  typeof root?.uri === "string" && root.uri.startsWith("at://") && typeof root?.cid === "string"
    ? { uri: root.uri, cid: root.cid }
    : null;

/**
 * Reads an account or a post of Bluesky from its public address, as a target the page can show:
 * the same fields an ActivityPub target has. `href` is a link `parseAtLink` understands.
 */
export async function previewAtLink(href, signal) {
  const link = parseAtLink(href);
  if (!link) throw new Problem("Not a Bluesky link", "It isn’t a Bluesky account or post.");
  const profile = await query("app.bsky.actor.getProfile", { actor: link.actor }, signal);
  const account = accountOf(profile);
  if (!link.rkey) {
    return {
      id: account.did,
      link: account.page.href,
      outbox: account.did,
      author: account.did,
      mention: account.mention,
      isActor: true,
      handle: account.handle,
      name: account.name,
      excerpt: text(profile.description, 600),
      date: "",
      visibility: null,
    };
  }
  const uri = `at://${account.did}/${POST}/${link.rkey}`;
  const { posts } = await query("app.bsky.feed.getPosts", { uris: uri }, signal);
  const post = Array.isArray(posts) ? posts.find((entry) => entry?.uri === uri) : null;
  if (!post) {
    throw new Problem("Couldn’t find this post", "It may be deleted, or hidden from public view.");
  }
  const author = accountOf(post.author);
  if (author.did !== account.did || typeof post.cid !== "string") {
    throw new Problem("This link doesn’t match", "Bluesky returned a post by someone else.");
  }
  return {
    id: uri,
    link: httpsUrl(`${author.page.href}/post/${link.rkey}`).href,
    outbox: author.did,
    author: author.did,
    mention: author.mention,
    isActor: false,
    handle: author.handle,
    name: author.name,
    excerpt: postText(post.record, 600),
    date: shortDate(post.record?.createdAt),
    visibility: "public",
    cid: post.cid,
    // Where its thread starts, for a reply to it: itself when it isn't a reply.
    root: rootOf(post.record?.reply?.root),
  };
}
