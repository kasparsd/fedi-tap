import { readJson } from "../http.js";
import { Problem, uncertain } from "../problem.js";
import { canResize, resizeImage } from "../resize.js";
import { cleanText, shortDate } from "../text.js";
import { APPVIEW, CLIENT_HOSTS, LIMITS } from "./config.js";
import { parseAtLink } from "./link.js";
import { previewPage } from "./page.js";
import { previewAtLink, profileOf } from "./read.js";
import { xrpc } from "./session.js";
import { facetsOf, MAX_GRAPHEMES, tooLong } from "./text.js";

const LIKE = "app.bsky.feed.like";
const REPOST = "app.bsky.feed.repost";
const FOLLOW = "app.bsky.graph.follow";

/** Nothing on this network answers to the link, which is also what another network's link looks like. */
function notOnBluesky(target, detail) {
  return new Problem(
    "Couldn’t open this link",
    "It isn’t a Bluesky post or profile, or a page that names one.",
    {
      link: { href: target, text: "Open the link in your browser" },
      postLink: target,
      detail,
      notFound: true,
    },
  );
}

/**
 * A post or profile of Bluesky, or a web page that names its Bluesky post. The public view is what an
 * account sees too, so the read is the same as the preview's.
 */
export async function resolve(_account, href) {
  const target = parseAtLink(href) ? await previewAtLink(href) : await previewPage(href);
  if (!target) throw notOnBluesky(href, "No Bluesky record is named by this link.");
  return target;
}

const rejected = async (response) => {
  const body = await readJson(response, 20000).catch(() => null);
  const reason = typeof body?.error === "string" ? `: ${body.error.slice(0, 200)}` : "";
  return new Problem(null, "Your server rejected it.", {
    steps: "Try again in a moment.",
    detail: `HTTP ${response.status}${reason}`,
  });
};

/** Creates one record in the account's own repository and returns its address. */
async function create(account, renew, collection, record) {
  const response = await xrpc(account, renew, "com.atproto.repo.createRecord", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      repo: account.did,
      collection,
      record: { $type: collection, ...record, createdAt: new Date().toISOString() },
    }),
  });
  if (!response.ok) throw await rejected(response);
  const { uri } = (await readJson(response, 20000)) ?? {};
  if (typeof uri !== "string") throw new Problem(null, "Your server didn’t say what it created.");
  return { collection, rkey: uri.split("/").pop() };
}

/** Likes, reposts or follows. Each is a record, which is what undoing deletes. */
export async function act(account, action, target, renew) {
  if (action === "follow") {
    if (!target.author)
      throw new Error("The author couldn’t be verified, so there is no one to follow.");
    const made = await create(account, renew, FOLLOW, { subject: target.author });
    return { undo: true, immediate: true, action, ...made };
  }
  if (target.isActor) throw new Error("Only Follow is available for a profile.");
  if (action !== "like" && action !== "repost") {
    throw new Error(`${action} isn’t available on Bluesky.`);
  }
  const made = await create(account, renew, action === "like" ? LIKE : REPOST, {
    subject: { uri: target.id, cid: target.cid },
  });
  return { undo: true, action, ...made };
}

/** Undoes what `act` did by deleting its record. */
export async function undo(account, sent, renew) {
  const response = await xrpc(account, renew, "com.atproto.repo.deleteRecord", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ repo: account.did, collection: sent.collection, rkey: sent.rkey }),
  });
  if (!response.ok) throw await rejected(response);
}

const POST = "app.bsky.feed.post";

/** The DID of a handle mentioned in a post, or null when nobody has it (it then stays plain text). */
const didOf = (handle) =>
  profileOf(handle).then(
    (profile) => (typeof profile?.did === "string" ? profile.did : null),
    () => null,
  );

/** Uploads one image to the account's server and returns the embed entry for it. */
async function upload(account, image, renew) {
  // The server publishes a file as it gets it, so a photo is redrawn first: that drops its metadata, the
  // camera's location among it. A GIF is sent as it is, as redrawing would stop it moving.
  const file = canResize(image.file)
    ? await resizeImage(image.file, LIMITS.imageBytes)
    : image.file;
  const response = await xrpc(account, renew, "com.atproto.repo.uploadBlob", {
    method: "POST",
    headers: { "Content-Type": file.type || "application/octet-stream" },
    body: file,
    signal: AbortSignal.timeout(90000),
  });
  if (!response.ok) throw await rejected(response);
  const { blob } = (await readJson(response, 20000)) ?? {};
  if (!blob || typeof blob !== "object") {
    throw new Problem(null, "Your server didn’t accept the image.", {
      detail: "The answer had no blob.",
    });
  }
  return { alt: image.alt?.trim() ?? "", image: blob };
}

/**
 * Sends a reply (to `draft.reply`) or a new post: the text with its facets, the images uploaded first
 * (up to four, each with its description), the language when one is set. A reply names the post it
 * answers and the first post of its thread. Posts are public. Nothing can be undone here, and a record
 * has no idempotency key, so an answer that was lost says the post may have gone through.
 */
export async function compose(account, draft, renew) {
  const { text = "", language = "", images = [], reply = null } = draft;
  const body = text.replace(/\r\n?/g, "\n").trim();
  if (!body && images.length === 0) throw new Error("Write something first.");
  if (tooLong(body)) {
    throw new Problem("The post is too long", `A post holds ${MAX_GRAPHEMES} characters at most.`);
  }
  if (reply && (reply.isActor || !reply.cid)) {
    throw new Error("There is no post to reply to.");
  }

  const embedded = [];
  for (const [index, image] of images.entries()) {
    try {
      embedded.push(await upload(account, image, renew));
    } catch (failure) {
      // Say which image, so the person knows what to remove or replace.
      if (failure instanceof Problem) {
        failure.message = `Image ${index + 1} (${image.file.name || "unnamed"}) wasn’t accepted. ${failure.message}`;
      }
      throw failure;
    }
  }

  const facets = await facetsOf(body, didOf);
  const parent = reply && { uri: reply.id, cid: reply.cid };
  try {
    await create(account, renew, POST, {
      text: body,
      ...(facets.length && { facets }),
      ...(language && { langs: [language] }),
      ...(reply && { reply: { root: reply.root ?? parent, parent } }),
      ...(embedded.length && { embed: { $type: "app.bsky.embed.images", images: embedded } }),
    });
  } catch (failure) {
    // A lost answer may hide a post that was made.
    if (!(failure instanceof Problem)) throw uncertain(String(failure?.message ?? failure));
    if (/^HTTP 5\d\d/.test(failure.detail)) throw uncertain(failure.detail);
    throw failure;
  }
  return { undo: false, action: reply ? "reply" : "post" };
}

const PAGE = 20;

/** One page of the author's own posts, newest first, as text: `{ items, next }`. */
export async function listOutbox(_account, target, _renew, cursor) {
  const url = new URL("/xrpc/app.bsky.feed.getAuthorFeed", APPVIEW);
  url.searchParams.set("actor", target.outbox);
  url.searchParams.set("filter", "posts_no_replies");
  url.searchParams.set("limit", String(PAGE));
  if (cursor) url.searchParams.set("cursor", cursor);
  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    credentials: "omit",
    cache: "no-store",
  });
  const body = response.ok ? await readJson(response) : null;
  if (!Array.isArray(body?.feed)) {
    throw new Problem("Couldn’t load the posts", "Bluesky couldn’t list them.", {
      steps: "Try again in a moment.",
      detail: `HTTP ${response.status}`,
    });
  }
  // A link of the web client this page reads, so that opening an item from the list works.
  const [host] = CLIENT_HOSTS;
  const items = body.feed
    // The feed also holds what the author reposted, which is someone else's.
    .filter((entry) => !entry.reason)
    .map(({ post }) => ({
      id: `https://${host}/profile/${post?.author?.did}/post/${String(post?.uri).split("/").pop()}`,
      name: "",
      excerpt: cleanText(post?.record?.text ?? "", 280),
      date: shortDate(post?.record?.createdAt),
    }))
    .filter((item) => item.excerpt);
  return { items, next: typeof body.cursor === "string" ? body.cursor : null };
}
