import { readJson } from "../http.js";
import { linkNotFound, Problem } from "../problem.js";
import { cleanText, shortDate } from "../text.js";
import { APPVIEW } from "./config.js";
import { parseAtLink } from "./link.js";
import { previewPage } from "./page.js";
import { previewAtLink } from "./read.js";
import { xrpc } from "./session.js";

const LIKE = "app.bsky.feed.like";
const REPOST = "app.bsky.feed.repost";
const FOLLOW = "app.bsky.graph.follow";

/**
 * A post or profile of Bluesky, or a web page that names its Bluesky post. The public view is what an
 * account sees too, so the read is the same as the preview's.
 */
export async function resolve(_account, href) {
  const target = parseAtLink(href) ? await previewAtLink(href) : await previewPage(href);
  if (!target)
    throw linkNotFound(href, "It isn’t a Bluesky post or profile, or a page that names one.");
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
    return { undo: true, action, ...made };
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

/** Writing a post is not built yet: sending says so, and nothing is sent. */
export async function compose() {
  throw new Problem(
    "Posting isn’t available yet",
    "Bluesky accounts can like, repost and follow so far.",
  );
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
  const items = body.feed
    .map(({ post }) => ({
      id: `https://bsky.app/profile/${post?.author?.did}/post/${String(post?.uri).split("/").pop()}`,
      name: "",
      excerpt: cleanText(post?.record?.text ?? "", 280),
      date: shortDate(post?.record?.createdAt),
    }))
    .filter((item) => item.excerpt);
  return { items, next: typeof body.cursor === "string" ? body.cursor : null };
}
