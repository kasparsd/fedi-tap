import { hasMention } from "../compose.js";
import {
  ACTIVITY_TYPE,
  ACTOR_ACCEPT,
  ACTOR_TYPES,
  AS_PROFILE,
  PUBLIC,
  PUBLIC_ACCEPT,
} from "../constants.js";
import { readJson } from "../http.js";
import {
  linkNotFound,
  networkProblem,
  notFediverse,
  otherKind,
  Problem,
  refused,
  uncertain,
} from "../problem.js";
import { requestSignal } from "../signal.js";
import { plainText, shortDate } from "../text.js";
import { homeEndpoint, httpsUrl, parseHandle } from "../url.js";

async function activityRequest(
  account,
  endpoint,
  body,
  contentType,
  signal = AbortSignal.timeout(20000),
) {
  const headers = { Authorization: `Bearer ${account.token}`, Accept: ACTOR_ACCEPT };
  if (contentType) headers["Content-Type"] = contentType;
  try {
    return await fetch(endpoint, {
      method: "POST",
      credentials: "omit",
      redirect: "error",
      cache: "no-store",
      headers,
      body,
      signal,
    });
  } catch (error) {
    throw networkProblem(error, { sent: endpoint === account.outbox });
  }
}

function activityId(value) {
  return httpsUrl(typeof value === "string" ? value : value?.id)?.href;
}

async function proxyRequest(account, id, renew) {
  const body = new URLSearchParams({ id });
  // Opening a link only reads, so the person may cancel it.
  const response = await activityRequest(account, account.proxy, body, undefined, requestSignal());
  if (response.status !== 401) return response;
  await renew();
  return activityRequest(account, account.proxy, body, undefined, requestSignal());
}

/**
 * The @user@host that names an author in a mention: from the actor when it has one, else from the
 * author's address (last path segment and host).
 */
export function mentionOf(handle, authorId) {
  if (handle.startsWith("@")) return handle;
  const url = new URL(authorId);
  const name = url.pathname.split("/").filter(Boolean).pop()?.replace(/^@/, "") || url.hostname;
  return `@${name}@${url.hostname}`;
}

function actorHandle(actor, id) {
  const known =
    parseHandle(actor?.webfinger) ||
    parseHandle(`${actor?.preferredUsername || ""}@${new URL(id).hostname}`);
  return known ? `@${known.handle}` : new URL(id).hostname;
}

/**
 * Returns the author's actor only when it proves who it is: its own id must equal the id the post
 * names. A session that ended is not hidden; any other failure just means "unverified".
 */
async function fetchAuthor(request, id) {
  try {
    const response = await request(id);
    const actor = response.ok ? await readJson(response) : null;
    const types = Array.isArray(actor?.type) ? actor.type : [actor?.type];
    return activityId(actor) === id && types.some((type) => ACTOR_TYPES.has(type)) ? actor : null;
  } catch (failure) {
    if (failure?.sessionEnded) throw failure;
    return null;
  }
}

const PUBLIC_NAMES = new Set([PUBLIC, "as:Public", "Public"]);

/**
 * Who can see a post, in the words a Mastodon status uses, from its own addressing: `public`,
 * `unlisted`, `private` (followers only) or `direct`. Null when the post names no recipients at
 * all, because then nothing says how far a reply may reach.
 */
export function audienceOf(object, followers) {
  const names = (value) => (Array.isArray(value) ? value : [value]).map(activityId).filter(Boolean);
  const raw = (value) => (Array.isArray(value) ? value : [value]).filter(Boolean);
  const isPublic = (value) => PUBLIC_NAMES.has(typeof value === "string" ? value : value?.id);
  const to = raw(object?.to);
  const cc = raw(object?.cc);
  if (to.length + cc.length === 0) return null;
  if (to.some(isPublic)) return "public";
  if (cc.some(isPublic)) return "unlisted";
  return followers && [...names(to), ...names(cc)].includes(followers) ? "private" : "direct";
}

function linkUrls(value) {
  const links = Array.isArray(value) ? value : [value];
  return links.map((link) => httpsUrl(typeof link === "string" ? link : link?.href));
}

function linkOrigins(value) {
  return linkUrls(value).map((url) => url?.origin);
}

/**
 * The page a person reads the post or profile on: its `url`, when that is on the object's own server
 * or the one that was opened (a post may claim any address, so no other is offered).
 */
export function pageLink(object, idUrl, requested) {
  return linkUrls(object?.url).find(
    (url) => url && (url.origin === idUrl.origin || url.origin === requested.origin),
  )?.href;
}

/** Opens a post or profile through the account's proxy and checks it is what was asked for. */
export function resolveTarget(account, target, renew) {
  return openTarget(target, (id) => proxyRequest(account, id, renew));
}

/**
 * Reads a post or profile straight from its own server, with no account, for the preview before
 * sign-in. The server must allow this page to read it (CORS).
 */
export function previewTarget(target) {
  return openTarget(target, (id) =>
    fetch(id, {
      headers: { Accept: PUBLIC_ACCEPT },
      credentials: "omit",
      cache: "no-store",
      signal: requestSignal(),
    }),
  );
}

/** `request(id)` fetches an address as ActivityPub; the object it returns is checked and described. */
async function openTarget(target, request) {
  const requested = new URL(target);
  const response = await request(target);
  if (!response.ok) {
    throw response.status === 404 || response.status === 410
      ? linkNotFound(target, `HTTP ${response.status}`)
      : new Problem("Couldn’t open this link", "Your server couldn’t load it.", {
          unloaded: true,
          steps:
            "Try again in a moment. If it keeps happening, the post may not be available to your server.",
          detail: `HTTP ${response.status}`,
        });
  }
  const object = await readJson(response);
  const idUrl = httpsUrl(object?.id);
  const id = idUrl?.href;
  const types = Array.isArray(object?.type) ? object.type : [object?.type];
  const isActor = types.some((type) => ACTOR_TYPES.has(type));
  const authors = Array.isArray(object?.attributedTo)
    ? object.attributedTo
    : [object?.attributedTo];
  const claimed = isActor ? id : authors.map(activityId).find(Boolean);
  const kind = types.find((type) => typeof type === "string" && type);
  // Not an object with an id and a type, as a web page or a plain API answer is: not Fediverse data.
  if (!id || !kind) {
    throw notFediverse(target, "The response had no HTTPS id or ActivityStreams type.");
  }
  if (!claimed) throw otherKind(target, kind);
  // The object must live at the link that was opened. A proxy may resolve an alias address, but then
  // the object has to name that address itself.
  if (idUrl.origin !== requested.origin && !linkOrigins(object.url).includes(requested.origin)) {
    throw new Problem(
      "This link doesn’t match",
      "Your server returned something from a different address.",
      { detail: `Opened ${requested.origin}, received ${idUrl.origin}` },
    );
  }
  const actor = isActor ? object : await fetchAuthor(request, claimed);
  const verified = Boolean(actor);
  const handle = verified ? actorHandle(actor, claimed) : idUrl.hostname;
  return {
    id,
    link: pageLink(object, idUrl, requested) ?? id,
    // Where the author's posts are listed, on the author's own server.
    outbox: verified
      ? (homeEndpoint(activityId(actor.outbox), new URL(claimed).origin)?.href ?? null)
      : null,
    author: verified ? claimed : null,
    mention: verified ? mentionOf(handle, claimed) : "",
    isActor,
    handle,
    name: verified
      ? plainText(actor.name, 100) || plainText(actor.preferredUsername, 100) || handle
      : "",
    excerpt: plainText(
      isActor ? object.summary : object.content || object.summary || object.name,
      600,
    ),
    date: shortDate(object.published),
    visibility: isActor ? null : audienceOf(object, activityId(actor?.followers)),
  };
}

const OUTBOX_PROBLEM = (detail) =>
  new Problem("Couldn’t load the posts", "Your server couldn’t read this outbox.", {
    steps: "Try again in a moment. Some servers don’t share a list of posts.",
    detail,
  });

async function readCollection(account, address, renew) {
  const response = await proxyRequest(account, address, renew);
  if (!response.ok) throw OUTBOX_PROBLEM(`HTTP ${response.status}`);
  const collection = await readJson(response);
  if (!collection || typeof collection !== "object") throw OUTBOX_PROBLEM("Not a collection.");
  return collection;
}

/** A post an outbox lists, as text only: nothing in it is shown as a link. Anything else is skipped. */
function outboxItem(entry) {
  const object = entry?.type === "Create" ? entry.object : entry;
  const id = httpsUrl(object?.id)?.href;
  if (!id || typeof object !== "object") return null;
  const excerpt = plainText(object.content || object.summary || object.name, 280);
  if (!excerpt) return null;
  const name = plainText(object.name, 120);
  return { id, name: name === excerpt ? "" : name, excerpt, date: shortDate(object.published) };
}

/**
 * One page of the author's outbox, read through the account's proxy: `{ items, next }`. The collection
 * may hold its items or point at a first page; every address stays on the author's own origin.
 * `cursor` is the `next` of an earlier page.
 */
export async function listOutbox(account, target, renew, cursor) {
  const origin = new URL(target.author).origin;
  const home = (value) => homeEndpoint(activityId(value), origin)?.href;
  let page;
  if (cursor) {
    const address = home(cursor);
    if (!address) throw OUTBOX_PROBLEM("The next page is on a different site.");
    page = await readCollection(account, address, renew);
  } else {
    page = await readCollection(account, target.outbox, renew);
    if (!Array.isArray(page.orderedItems)) {
      const first = home(page.first);
      page = Array.isArray(page.first?.orderedItems)
        ? page.first
        : first
          ? await readCollection(account, first, renew)
          : {};
    }
  }
  const entries = Array.isArray(page.orderedItems) ? page.orderedItems : [];
  return { items: entries.map(outboxItem).filter(Boolean), next: home(page.next) ?? null };
}

/** Blank lines separate paragraphs, single newlines become line breaks, and every character is escaped. */
export function replyHtml(text) {
  return text
    .replace(/\r\n?/g, "\n")
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)
    .map((paragraph) => {
      const escaped = paragraph
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;");
      return `<p>${escaped.replaceAll("\n", "<br>")}</p>`;
    })
    .join("");
}

/**
 * A reply reaches the people the post reached, never more: public to the public, unlisted to the
 * followers with the public only on cc, followers-only to the followers, direct to the author alone.
 * Whatever can't be addressed that way is refused rather than widened.
 */
function replyAddressing(visibility, author, account) {
  const mentioned = author ? [author] : [];
  if (visibility === "public") return { to: [PUBLIC], cc: mentioned };
  if (visibility === "unlisted" && account.followers) {
    return { to: [account.followers], cc: [PUBLIC, ...mentioned] };
  }
  if (visibility === "private" && account.followers) {
    return { to: [account.followers], cc: mentioned };
  }
  if (visibility === "direct" && author) return { to: [author], cc: [] };
  throw new Error("FediTap can’t tell who may see this post, so it won’t reply to it.");
}

export function makeActivity(action, target, account) {
  const { id, author, isActor } = target;
  const context = { "@context": AS_PROFILE };
  if (action === "follow") {
    if (!author) throw new Error("The author couldn’t be verified, so there is no one to follow.");
    return { ...context, type: "Follow", object: author, to: [author] };
  }
  if (isActor) throw new Error("Only Follow is available for a profile.");
  const addressing = { to: author ? [author] : [PUBLIC], cc: author ? [PUBLIC] : [] };
  if (action === "like") return { ...context, type: "Like", object: id, ...addressing };
  if (action === "repost") {
    return { ...context, type: "Announce", object: id, to: [PUBLIC], cc: [account.followers] };
  }
  throw new Error("This action isn’t available on this server.");
}

/**
 * Who a new post goes to: public to the public with the followers on cc; unlisted to the followers with
 * the public on cc; followers only to the followers. "Mentioned people only" needs recipients a new post
 * doesn't have, and a post to followers needs the followers' address, so they are refused.
 */
function postAddressing(visibility, account) {
  const followers = account.followers;
  if (visibility === "public") return { to: [PUBLIC], cc: followers ? [followers] : [] };
  if (visibility === "unlisted" && followers) return { to: [followers], cc: [PUBLIC] };
  if (visibility === "private" && followers) return { to: [followers], cc: [] };
  throw new Error("FediTap can’t address a post that way on this server.");
}

/**
 * A reply names its author separately from the text. A post written from a profile can explicitly
 * mention that profile without being a reply. The language, when set, is the key of `contentMap`.
 */
export function makeNote(draft, account) {
  const { text = "", language = "", reply = null, profile = null, visibility } = draft;
  if (!text.trim()) throw new Error("Write something first.");
  const recipient =
    reply ?? (profile?.isActor && hasMention(text, profile.mention) ? profile : null);
  const author = recipient?.author ?? null;
  const addressing = reply
    ? replyAddressing(visibility ?? reply.visibility, author, account)
    : postAddressing(visibility ?? "public", account);
  if (!reply && author && !addressing.cc.includes(author)) addressing.cc.push(author);
  const content = replyHtml(text);
  const note = { type: "Note", content, ...addressing };
  if (reply) note.inReplyTo = reply.id;
  if (language) note.contentMap = { [language]: content };
  if (author) note.tag = [{ type: "Mention", href: author, name: recipient.mention }];
  return { "@context": AS_PROFILE, type: "Create", ...addressing, object: note };
}

/**
 * The new activity's ID, on the outbox's origin, or null. `Location` names it, but a page on another
 * origin only sees that header when the server exposes it (CORS), and WordPress doesn't. The answer
 * may carry the stored activity instead, which counts only when it has the type that was sent.
 */
async function createdId(response, outbox, type) {
  const own = (value) => {
    const url = httpsUrl(value);
    return url && url.origin === new URL(outbox).origin && !url.hash ? url.href : null;
  };
  const located = own(response.headers.get("Location"));
  if (located) return located;
  // The activity was accepted: an answer that can't be read only costs the ID.
  const stored = await readJson(response).catch(() => null);
  return stored?.type === type ? own(stored.id) : null;
}

/**
 * Sends an activity through the outbox, refreshing the token once on a 401. Resolves with the new
 * activity's ID, or null when the server didn't say it.
 */
async function postActivity(account, activity, renew) {
  // Some servers don't fill the actor in from the token.
  const body = JSON.stringify({ ...activity, actor: account.actor });
  const send = async () => {
    try {
      return await activityRequest(account, account.outbox, body, ACTIVITY_TYPE);
    } catch (failure) {
      // A timeout or dropped connection says nothing about whether the server got the request.
      throw uncertain(failure.detail);
    }
  };
  let response = await send();
  if (response.status === 401) {
    await renew();
    response = await send();
  }
  if (response.status === 401) {
    throw refused();
  }
  if (response.status >= 500 || response.status === 408) throw uncertain(`HTTP ${response.status}`);
  if (!response.ok) {
    throw new Problem(null, "Your server rejected it.", {
      steps: "Try again in a moment.",
      detail: `HTTP ${response.status}`,
    });
  }
  return createdId(response, account.outbox, activity.type);
}

export async function sendActivity(account, action, target, renew) {
  const activity = makeActivity(action, target, account);
  const id = await postActivity(account, activity, renew);
  return { id, to: activity.to, cc: activity.cc, undo: Boolean(id) };
}

export async function composeNote(account, draft, renew) {
  const activity = makeNote(draft, account);
  await postActivity(account, activity, renew);
  return { undo: false, action: draft.reply ? "reply" : "post" };
}

export function undoActivity(account, sent, renew) {
  const undo = { "@context": AS_PROFILE, type: "Undo", object: sent.id, to: sent.to };
  if (sent.cc) undo.cc = sent.cc;
  return postActivity(account, undo, renew);
}
