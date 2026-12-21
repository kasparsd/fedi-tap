import { hasMention } from "../compose.js";
import { readJson } from "../http.js";
import { linkNotFound, Problem, uncertain } from "../problem.js";
import { plainText, shortDate } from "../text.js";
import { randomString } from "../token.js";
import { httpsUrl } from "../url.js";
import { call, rejected } from "./api.js";

const first = (list) => (Array.isArray(list) ? list[0] : undefined);
const lives = (origin, ...urls) => urls.some((url) => httpsUrl(url)?.origin === origin);

/** `user@host` for an account: the server leaves the host off accounts of its own. */
function fullAcct(account, home) {
  const acct = typeof account?.acct === "string" ? account.acct : "";
  return acct.includes("@") ? acct : `${acct}@${home.split("@").pop()}`;
}

/** The page to read it on: the object's `url` on its own server or the one opened, else its id. */
function pageLink(page, idUrl, requested) {
  const link = httpsUrl(page);
  return link && (link.origin === idUrl.origin || link.origin === requested.origin)
    ? link.href
    : idUrl.href;
}

/** Opens a post or profile by searching for its address on the account's server. */
export async function resolve(account, url, renew) {
  const requested = new URL(url);
  const query = new URLSearchParams({ q: url, resolve: "true", limit: "1" });
  const response = await call(account, `/api/v2/search?${query}`, {}, renew);
  if (!response.ok) {
    throw new Problem("Couldn’t open this link", "Your server couldn’t load it.", {
      unloaded: true,
      steps:
        "Try again in a moment. If it keeps happening, the post may not be available to your server.",
      detail: `HTTP ${response.status}`,
    });
  }
  const result = await readJson(response);
  const status = first(result?.statuses);
  const profile = status ? null : first(result?.accounts);
  const object = status ?? profile;
  if (!object) throw linkNotFound(url, "The search returned no post or profile.");

  const author = status ? status.account : profile;
  const authorId = httpsUrl(author?.uri)?.href;
  const idUrl = httpsUrl(status ? status.uri : author?.uri);
  if (!idUrl || typeof object.id !== "string" || !authorId || typeof author.id !== "string") {
    throw new Problem("This isn’t a post or profile", "No post or profile came back.", {
      detail: "The response had no HTTPS id or author.",
    });
  }
  // The object must live at the link that was opened, as with ActivityPub.
  if (!lives(requested.origin, idUrl.href, object.url)) {
    throw new Problem(
      "This link doesn’t match",
      "Your server returned something from a different address.",
      { detail: `Opened ${requested.origin}, received ${idUrl.origin}` },
    );
  }
  const acct = fullAcct(author, account.handle);
  return {
    id: idUrl.href,
    link: pageLink(object.url, idUrl, requested),
    author: authorId,
    mention: `@${acct}`,
    isActor: !status,
    handle: `@${acct}`,
    name: plainText(author.display_name, 100) || plainText(author.username, 100) || `@${acct}`,
    excerpt: plainText(status ? status.content || status.spoiler_text : profile.note, 600),
    date: status ? shortDate(status.created_at) : "",
    statusId: status ? object.id : null,
    accountId: author.id,
    outbox: author.id,
    visibility: typeof status?.visibility === "string" ? status.visibility : "public",
  };
}

const PAGE = 20;

/** One page of the author's own posts, newest first, as text: `{ items, next }`. `cursor` is the last id seen. */
export async function listOutbox(account, target, renew, cursor) {
  const query = new URLSearchParams({ limit: String(PAGE), exclude_reblogs: "true" });
  if (cursor) query.set("max_id", cursor);
  const response = await call(
    account,
    `/api/v1/accounts/${encodeURIComponent(target.outbox)}/statuses?${query}`,
    {},
    renew,
  );
  const list = response.ok ? await readJson(response) : null;
  if (!Array.isArray(list)) {
    throw new Problem("Couldn’t load the posts", "Your server couldn’t list them.", {
      steps: "Try again in a moment.",
      detail: `HTTP ${response.status}`,
    });
  }
  const items = list
    .map((status) => ({
      id: httpsUrl(status?.uri)?.href,
      name: "",
      excerpt: plainText(status?.content || status?.spoiler_text, 280),
      date: shortDate(status?.created_at),
    }))
    .filter((item) => item.id && item.excerpt);
  const last = list.at(-1)?.id;
  return { items, next: list.length >= PAGE && typeof last === "string" ? last : null };
}

async function post(account, path, options, renew) {
  const response = await call(account, path, { method: "POST", ...options }, renew);
  if (!response.ok) throw await rejected(response);
  return response;
}

/** Mastodon takes plain text and uses mentions to reach the author of a restricted reply. */
export function statusText(text, reply, visibility = reply?.visibility) {
  const body = text.replace(/\r\n?/g, "\n").trim();
  if (!reply?.author || !reply.mention || (visibility !== "private" && visibility !== "direct")) {
    return body;
  }
  if (hasMention(body, reply.mention)) return body;
  return body ? `${reply.mention} ${body}` : reply.mention;
}

const id = encodeURIComponent;

/** Sends like, repost, bookmark or follow. The result says what undoing it needs. */
export async function act(account, action, target, renew) {
  if (action === "follow") {
    if (!target.author || !target.accountId) {
      throw new Error("The author couldn’t be verified, so there is no one to follow.");
    }
    await post(account, `/api/v1/accounts/${id(target.accountId)}/follow`, {}, renew);
    return { undo: true, action, accountId: target.accountId };
  }
  if (target.isActor) throw new Error("Only Follow is available for a profile.");
  const statusId = target.statusId;
  if (action === "like") {
    await post(account, `/api/v1/statuses/${id(statusId)}/favourite`, {}, renew);
    return { undo: true, action, statusId };
  }
  if (action === "repost") {
    await post(account, `/api/v1/statuses/${id(statusId)}/reblog`, {}, renew);
    return { undo: true, action, statusId };
  }
  if (action === "bookmark") {
    await post(account, `/api/v1/statuses/${id(statusId)}/bookmark`, {}, renew);
    return { undo: true, action, statusId };
  }
  throw new Error("This action isn’t available here.");
}

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

// An image the server is still processing answers 202; asking for it says 206 until it is ready.
async function processed(account, mediaId, renew) {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    await sleep(attempt === 0 ? 300 : 1000);
    const response = await call(account, `/api/v1/media/${id(mediaId)}`, {}, renew);
    if (response.status === 200) return;
    if (response.status !== 206) throw await rejected(response);
  }
  throw new Problem(null, "Your server is still processing the image.", {
    steps: "Try again in a moment.",
    detail: "The image wasn’t ready after 20 seconds.",
  });
}

/** Uploads one image with its description and returns the server's id for it. */
async function upload(account, image, renew) {
  const form = new FormData();
  form.set("file", image.file, image.file.name || "image");
  const description = image.alt?.trim();
  if (description) form.set("description", description);
  const response = await call(
    account,
    "/api/v2/media",
    { method: "POST", body: form, timeout: 90000, uploading: true },
    renew,
  );
  if (!response.ok) throw await rejected(response);
  const media = await readJson(response, 20000);
  if (typeof media?.id !== "string") {
    throw new Problem(null, "Your server didn’t accept the image.", {
      detail: "The answer had no media id.",
    });
  }
  if (response.status === 202) await processed(account, media.id, renew);
  return media.id;
}

/**
 * Sends a reply (to `draft.reply`) or a new post: plain text, the images uploaded first, and the
 * language when one is set. A reply has the visibility it is given (never wider than the post it answers),
 * else that of the post. A new post has the visibility chosen (public when none). The idempotency key belongs
 * to the draft, so sending the same draft again after an unclear answer can't post it twice. The result
 * says nothing can be undone.
 */
export async function compose(account, draft, renew) {
  const { text = "", language = "", images = [], reply = null, visibility } = draft;
  if (!text.trim() && images.length === 0) throw new Error("Write something first.");
  const mediaIds = [];
  for (const [index, image] of images.entries()) {
    try {
      mediaIds.push(await upload(account, image, renew));
    } catch (failure) {
      // Say which image, so the person knows what to remove or replace.
      if (failure instanceof Problem) {
        failure.message = `Image ${index + 1} (${image.file.name || "unnamed"}) wasn’t accepted. ${failure.message}`;
      }
      throw failure;
    }
  }
  const form = new URLSearchParams({
    status: statusText(text, reply, visibility),
    visibility: reply ? (visibility ?? reply.visibility) : (visibility ?? "public"),
  });
  if (reply) form.set("in_reply_to_id", reply.statusId);
  if (language) form.set("language", language);
  for (const mediaId of mediaIds) form.append("media_ids[]", mediaId);
  try {
    await post(
      account,
      "/api/v1/statuses",
      { form, headers: { "Idempotency-Key": draft.idempotencyKey || randomString() } },
      renew,
    );
  } catch (failure) {
    // Not every server honors the idempotency key, so a lost answer may hide a post that was made.
    if (failure?.detail?.startsWith("Possible CORS block") || /^HTTP 5\d\d/.test(failure?.detail)) {
      throw uncertain(failure.detail);
    }
    throw failure;
  }
  return { undo: false, action: reply ? "reply" : "post" };
}

const UNDO = {
  like: (sent) => `/api/v1/statuses/${id(sent.statusId)}/unfavourite`,
  repost: (sent) => `/api/v1/statuses/${id(sent.statusId)}/unreblog`,
  follow: (sent) => `/api/v1/accounts/${id(sent.accountId)}/unfollow`,
  bookmark: (sent) => `/api/v1/statuses/${id(sent.statusId)}/unbookmark`,
};

export async function undo(account, sent, renew) {
  const path = UNDO[sent?.action]?.(sent);
  if (!path) throw new Error("This can’t be undone.");
  await post(account, path, {}, renew);
}

/**
 * People on the server's view of the network matching `q`, as handles with their server written out. While
 * one is typing only those the server already knows are asked for: looking a handle up elsewhere is slow.
 */
export async function people(account, q, renew, signal, { typing = false } = {}) {
  const query = { q, type: "accounts", limit: "8", resolve: String(!typing) };
  const path = `/api/v2/search?${new URLSearchParams(query)}`;
  const response = await call(account, path, { signal }, renew);
  if (!response.ok) throw await rejected(response);
  const body = await readJson(response, 200000);
  const home = new URL(account.api).host;
  return (Array.isArray(body?.accounts) ? body.accounts : [])
    .filter((each) => typeof each?.acct === "string" && each.acct.length <= 300)
    .map((each) => ({
      handle: `@${each.acct.includes("@") ? each.acct : `${each.acct}@${home}`}`,
      name: typeof each.display_name === "string" ? each.display_name.slice(0, 100) : "",
    }));
}
