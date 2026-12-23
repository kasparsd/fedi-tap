// Mock ActivityPub and Mastodon-API server with an OAuth 2.0 (PKCE) provider, used by `npm run dev`
// and `npm run preview` as Vite middleware on the same origin as the app.
//
//   npm run dev            # https://localhost:8443/_dev/
//   PORT=9000 DELAY_MS=1500 npm run dev
//
// The app only works over HTTPS and checks client.json against the page URL,
// so this middleware serves a generated client.json for whatever origin it runs on.
// Nothing here is used in production.

import { execFileSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { atproto, resetAtproto } from "./mock-atproto.js";
import { mockRelay, NOSTR_SAMPLES } from "./mock-nostr.js";
import { SITE_LINKS, site } from "./mock-site.js";

const ROOT = resolve(fileURLToPath(new URL("../../..", import.meta.url)));
export const PORT = Number(process.env.PORT || 8443);
const DELAY_MS = Number(process.env.DELAY_MS ?? 400);
// The name other devices reach this server by, to try the app on a phone (PUBLIC_HOST=192.168.1.20).
const PUBLIC_HOST = process.env.PUBLIC_HOST || "localhost";
const ORIGIN = `https://${PUBLIC_HOST}:${PORT}`;
// Pages that may act as the OAuth client: this server's own, and the published one when PAGE is set
// (PAGE=https://kasparsd.github.io/fedi-tap/), to try the real page and Shortcut against this server.
const PAGE = process.env.PAGE ? new URL(process.env.PAGE).href : `${ORIGIN}/`;
const PAGES = new Set([`${ORIGIN}/`, PAGE]);
const AS2 = "https://www.w3.org/ns/activitystreams";

// ---- Fixtures -------------------------------------------------------------

// Each account is a "server user". `tokenSeconds` and `quirk` exercise token
// refresh and error paths in the app.
const USERS = {
  alice: { name: "Alice Example", about: "Normal account. Everything works." },
  shorty: {
    name: "Shorty",
    about: "Access token lives 61 s: every action refreshes first.",
    tokenSeconds: 61,
  },
  flaky: {
    name: "Flaky",
    about: "First access token is rejected with 401: tests refresh and retry.",
    quirk: "flaky",
  },
  erin: {
    name: "Erin (revoked)",
    about: "Refresh fails with invalid_grant: tests 'sign in again'.",
    quirk: "revoked",
    tokenSeconds: 61,
  },
  mismatch: {
    name: "Mismatch",
    about: "Authorizes as Shorty, not the typed profile: tests that the server decides.",
    quirk: "mismatch",
  },
  // Mastodon-API accounts: no ActivityPub API, a token that never expires and no refresh token.
  mario: {
    name: "Mario (Mastodon)",
    about: "Mastodon-style account. Sign in registers an app; the token never expires.",
    kind: "mastodon",
    privacy: "public",
  },
  quiet: {
    name: "Quiet (Mastodon)",
    about: "Mastodon-style account whose default for new posts is followers only.",
    kind: "mastodon",
    privacy: "private",
  },
  gone: {
    name: "Gone (Mastodon)",
    about: "Mastodon-style account whose token is rejected after sign-in: tests 'sign in again'.",
    kind: "mastodon",
    quirk: "unauthorized",
  },
};

const actorId = (name) => `${ORIGIN}/users/${name}`;
const AUTHORS = {
  alice: { id: actorId("alice"), name: "Alice Example" },
  shorty: { id: actorId("shorty"), name: "Shorty" },
  flaky: { id: actorId("flaky"), name: "Flaky" },
  erin: { id: actorId("erin"), name: "Erin" },
  mismatch: { id: actorId("mismatch"), name: "Mismatch" },
  mario: { id: actorId("mario"), name: "Mario (Mastodon)" },
  quiet: { id: actorId("quiet"), name: "Quiet (Mastodon)" },
  gone: { id: actorId("gone"), name: "Gone (Mastodon)" },
  // Remote authors the signed-in account can interact with.
  zed: { id: `${ORIGIN}/users/zed`, name: "Zed Remote", summary: "A profile you can follow." },
  dana: { id: `${ORIGIN}/users/dana`, name: "Dana Writer" },
  kaspars: { id: "https://kaspars.net/author/kaspars", name: "Kaspars Dambis" },
};

const NOTES = {
  1: {
    author: "dana",
    content:
      "<p>Just shipped a tiny share sheet shortcut for the Fediverse. It stays out of the way until you need it.</p>",
  },
  2: {
    author: "zed",
    content:
      "<p>A longer post to see how the card truncates. ".repeat(1) +
      'Progressive disclosure means the first screen shows only what matters, and the rest waits behind a tap. Details live in sheets, destructive actions ask first, and the main task never moves. </p><p>Second paragraph with <a href="https://example.com">a link</a> and some <strong>markup</strong> that must render as plain text.</p>',
  },
  3: { author: "dana", content: "<p>Reply target: a short post.</p>" },
  // Hostile markup: only the words may reach the page, as text.
  5: {
    author: "zed",
    content:
      "<p>Safe words.</p><script>window.__pwned = 1</script><style>body{display:none}</style>" +
      '<img src=x onerror="window.__pwned = 2"><a href="javascript:window.__pwned=3" onclick="window.__pwned=4">click</a>' +
      '<iframe src="https://evil.example/"></iframe><svg onload="window.__pwned=5"><text>vector</text></svg>' +
      "<p>&lt;b&gt;not bold&lt;/b&gt;\u202Eevil\u200B end</p>",
  },
  4: {
    author: "zed",
    content: "<p>A followers-only post: a reply must stay followers-only.</p>",
    visibility: "private",
  },
  // A real blog post, as the WordPress ActivityPub plugin federates it: used for the README screenshots.
  6: {
    author: "kaspars",
    id: "https://kaspars.net/blog/high-power-capacity-battery-power-tools",
    url: "https://kaspars.net/blog/high-power-capacity-battery-power-tools",
    published: "2026-10-08T08:34:26Z",
    content:
      "<p>Building High Capacity 18V/20Ah Battery for Makita Power Tools (Electronics)</p><p>Note: work in progress (lab notes). My Makita grass trimmer lasts about 15 minutes with two 18V/6Ah batteries (each rated at 108Wh). Makita now offers 12Ah/216Wh LXT packs (released in 2025) but I wanted something even more capable so I bought two 20-cell DIY kits on AliExpress instead.</p>",
  },
};

const TARGET_ALIASES = {
  // Realistic-looking URLs that resolve to fixtures, as a remote server would.
  "https://social.example/@dana/1": { type: "note", key: 1 },
  "https://social.example/@zed/2": { type: "note", key: 2 },
  "https://social.example/@zed": { type: "actor", key: "zed" },
  "https://kaspars.net/blog/high-power-capacity-battery-power-tools": { type: "note", key: 6 },
  "https://kaspars.net/author/kaspars": { type: "actor", key: "kaspars" },
};

// Addressing as a server publishes it, from the fixture's visibility.
function addressing(visibility, author, mentioned) {
  const followers = `${author.id}/followers`;
  const PUBLIC = "https://www.w3.org/ns/activitystreams#Public";
  if (visibility === "private") return { to: [followers], cc: [] };
  if (visibility === "direct") return { to: [mentioned], cc: [] };
  if (visibility === "unlisted") return { to: [followers], cc: [PUBLIC] };
  return { to: [PUBLIC], cc: [followers] };
}

function noteObject(key) {
  const note = NOTES[key];
  const author = AUTHORS[note.author];
  return {
    ...addressing(note.visibility, author, `${ORIGIN}/users/alice`),
    "@context": AS2,
    id: note.id ?? `${ORIGIN}/notes/${key}`,
    type: "Note",
    attributedTo: author.id,
    content: note.content,
    published: note.published ?? "2026-11-17T09:30:00Z",
    url: note.url ?? `https://social.example/@${note.author}/${key}`,
  };
}

/** A drawn profile photo, so tests and the dev server need no outside images. */
const avatarSvg = (name) => {
  const hue = [...name].reduce((sum, char) => sum + char.charCodeAt(0) * 47, 0) % 360;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" fill="hsl(${hue} 60% 75%)"/><path d="M5 40c0-10 7-15 15-15s15 5 15 15z" fill="hsl(${hue} 40% 30%)"/><circle cx="20" cy="17" r="8" fill="#e8b996"/></svg>`;
};
// Which mock accounts have a photo. "erin" names one that isn't there; the rest have none.
const PHOTOS = new Set(["alice", "mario"]);
const photoOf = (name) =>
  PHOTOS.has(name) || name === "erin" ? `${ORIGIN}/avatars/${name}.svg` : undefined;

function actorObject(name, { forLogin = false } = {}) {
  const author = AUTHORS[name];
  const base = {
    "@context": AS2,
    id: author.id,
    type: "Person",
    preferredUsername: name,
    name: author.name,
    summary: author.summary,
    url: author.id,
    outbox: `${author.id}/outbox`,
    followers: `${author.id}/followers`,
  };
  if (!forLogin) return base;
  return {
    ...base,
    ...(photoOf(name) && { icon: { type: "Image", url: photoOf(name) } }),
    webfinger: `${name}@${PUBLIC_HOST}`,
    inbox: `${author.id}/inbox`,
    outbox: `${author.id}/outbox`,
    followers: `${author.id}/followers`,
    // A Mastodon actor has an outbox but no client API, so the app probes its Mastodon API instead.
    endpoints:
      USERS[name]?.kind === "mastodon"
        ? { sharedInbox: `${ORIGIN}/inbox` }
        : {
            proxyUrl: `${ORIGIN}/proxy`,
            ...(flags.apiOff
              ? {}
              : {
                  oauthAuthorizationEndpoint: `${ORIGIN}/oauth/authorize`,
                  oauthTokenEndpoint: `${ORIGIN}/oauth/token`,
                }),
          },
  };
}

// The posts of an author as a server lists them: the collection points at pages of two, newest last in
// the fixtures, so a person with three posts has a second page.
const OUTBOX_PAGE = 2;
function outboxDocument(name, pageNumber) {
  const author = AUTHORS[name];
  const id = `${author.id}/outbox`;
  const keys = Object.keys(NOTES).filter((key) => NOTES[key].author === name);
  if (!pageNumber) {
    return {
      "@context": AS2,
      id,
      type: "OrderedCollection",
      totalItems: keys.length,
      first: `${id}?page=1`,
    };
  }
  const number = Math.max(1, Number(pageNumber) || 1);
  const slice = keys.slice((number - 1) * OUTBOX_PAGE, number * OUTBOX_PAGE);
  return {
    "@context": AS2,
    id: `${id}?page=${number}`,
    type: "OrderedCollectionPage",
    partOf: id,
    orderedItems: slice.map((key) => ({
      type: "Create",
      actor: author.id,
      object: noteObject(key),
    })),
    ...(keys.length > number * OUTBOX_PAGE && { next: `${id}?page=${number + 1}` }),
  };
}

function resolveTarget(id) {
  // Answers that are not a post or profile: an ordinary page's JSON, and a Fediverse collection.
  if (id === `${ORIGIN}/web/page`) return { title: "An ordinary web page" };
  if (id === `${ORIGIN}/web/collection`) {
    return { id, type: "OrderedCollection", totalItems: 0 };
  }
  const outbox = URL.canParse(id) ? new URL(id) : null;
  const listed = outbox?.origin === ORIGIN && /^\/users\/([a-z]+)\/outbox$/.exec(outbox.pathname);
  if (listed && AUTHORS[listed[1]])
    return outboxDocument(listed[1], outbox.searchParams.get("page"));
  // A web page that answers ActivityPub for its own address (tools/mock-site.js, post-negotiated).
  if (id === `${ORIGIN}/site/post-negotiated/`) return { ...noteObject(1), id };
  const alias = TARGET_ALIASES[id];
  if (alias?.type === "note") return noteObject(alias.key);
  if (alias?.type === "actor") return actorObject(alias.key);
  const note = new RegExp(`^${ORIGIN}/notes/(\\d+)$`).exec(id);
  if (note && NOTES[note[1]]) return noteObject(note[1]);
  const actor = new RegExp(`^${ORIGIN}/users/([a-z]+)$`).exec(id);
  if (actor && AUTHORS[actor[1]]) return actorObject(actor[1]);
  return null;
}

// ---- State ----------------------------------------------------------------

const codes = new Map(); // code -> { user, challenge, redirect, state }
const accessTokens = new Map(); // token -> { user, expires, dead }
const refreshTokens = new Map(); // token -> user
const flakyIssued = new Set();
const activities = [];
const apps = new Map(); // client_id -> { secret, redirect, scopes }  (Mastodon-style registered apps)
// Whose profile a sign-in started from, to preselect on the approval page: the one fetched last before the
// page asked for the OAuth metadata. A server named alone fetches none.
const hint = { fetched: null, signingIn: null };
const posted = new Map(); // Idempotency-Key -> status
const media_uploads = new Map(); // media id -> { id, type, description }
const flags = { apiOff: false, cimd: false }; // toggled from /_dev/: hides OAuth endpoints like a server with the API disabled

const log = (...parts) => console.log(new Date().toISOString().slice(11, 19), ...parts);
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const random = () => randomBytes(24).toString("base64url");

function issueTokens(user, scope) {
  const def = USERS[user];
  const access = random();
  const refresh = random();
  const seconds = def.tokenSeconds ?? 3600;
  // The flaky account's very first access token is dead on arrival.
  const dead = def.quirk === "flaky" && !flakyIssued.has(user);
  if (dead) flakyIssued.add(user);
  if (def.kind === "mastodon") {
    // Mastodon issues a token that never expires and has no refresh token.
    accessTokens.set(access, {
      user,
      expires: Infinity,
      gone: def.quirk === "unauthorized",
    });
    return {
      access_token: access,
      token_type: "Bearer",
      scope: scope || "read write follow",
      created_at: Math.floor(Date.now() / 1000),
    };
  }
  accessTokens.set(access, { user, expires: Date.now() + seconds * 1000, dead });
  refreshTokens.set(refresh, user);
  return {
    access_token: access,
    refresh_token: refresh,
    token_type: "Bearer",
    expires_in: seconds,
    scope: "read write",
  };
}

// ---- HTTP helpers ---------------------------------------------------------

function send(res, status, body, type = "application/json", extra = {}) {
  const payload = typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": type,
    "Cache-Control": "no-store",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Authorization, Content-Type, Accept, Idempotency-Key, DPoP",
    "Access-Control-Expose-Headers": "DPoP-Nonce, WWW-Authenticate",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    ...extra,
  });
  res.end(payload);
}

async function readBytes(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return Buffer.concat(chunks);
}
const readBody = async (req) => (await readBytes(req)).toString("utf8");

// `gone` tokens only work for verify_credentials, as if revoked right after sign-in.
function bearer(req, { allowGone = false } = {}) {
  const match = /^Bearer (.+)$/.exec(req.headers.authorization || "");
  const record = match && accessTokens.get(match[1]);
  if (!record || record.dead || record.expires <= Date.now()) return null;
  if (record.gone && !allowGone) return null;
  return record;
}

function page(title, body) {
  return `<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1">
<title>${title}</title><style>
:root{color-scheme:light dark;font:16px/1.5 -apple-system,system-ui,sans-serif}
body{max-width:34rem;margin:0 auto;padding:1.5rem 1rem 4rem}
button,select{font:inherit;padding:.6rem .9rem;border-radius:.5rem;border:1px solid #8886;margin:.25rem .25rem .25rem 0}
button.primary{background:#007aff;color:#fff;border-color:#007aff}
code{background:#8882;padding:.1rem .3rem;border-radius:.25rem}
li{margin:.4rem 0} small{opacity:.7} .tag{font-size:.75rem;background:#8882;border-radius:1rem;padding:.1rem .5rem}
</style>${body}`;
}

const esc = (s) =>
  String(s).replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c],
  );

// ---- Routes ---------------------------------------------------------------

function devIndex() {
  const users = Object.entries(USERS)
    .map(
      ([name, def]) =>
        `<li><code>${ORIGIN}/users/${name}</code><br><small>${esc(def.about)}</small></li>`,
    )
    .join("");
  const share = (url) => `/?url=${encodeURIComponent(url)}`;
  const links = [
    ["Shared post (Dana)", share(`${ORIGIN}/notes/1`)],
    ["Shared long post (Zed)", share(`${ORIGIN}/notes/2`)],
    ["Shared remote-style post URL", share("https://social.example/@dana/1")],
    ["Shared profile", share(`${ORIGIN}/users/zed`)],
    ["Shared followers-only post (Zed, for Mastodon accounts)", share(`${ORIGIN}/notes/4`)],
    ["Shared missing post (404)", share(`${ORIGIN}/notes/404`)],
    ["Shared Bluesky post (atproto)", share(`${ORIGIN}/profile/alice.test/post/3kpostaaaaaaa`)],
    ["Shared Bluesky profile (atproto)", share(`${ORIGIN}/profile/alice.test`)],
    ["Shared Nostr post", share(`nostr:${NOSTR_SAMPLES.note}`)],
    ["Shared Nostr long-form post", share(`nostr:${NOSTR_SAMPLES.article}`)],
    ["Shared Nostr profile", share(`nostr:${NOSTR_SAMPLES.profile}`)],
    ["Shared Nostr post, author with no profile", share(`nostr:${NOSTR_SAMPLES.unnamed}`)],
    ["Shared missing Nostr post", share(`nostr:${NOSTR_SAMPLES.missing}`)],
    ...SITE_LINKS.map(([label, path]) => [`Web page: ${label}`, share(`${ORIGIN}${path}`)]),
    ["Opened from the Shortcut, no link", "/?via=shortcut"],
    ["No link", "/"],
  ]
    .map(([label, href]) => `<li><a href="${href}">${label}</a></li>`)
    .join("");
  return page(
    "FediTap dev",
    `<h1>FediTap dev server</h1>
<p>Mock ActivityPub + OAuth on <code>${ORIGIN}</code>. Sign in by entering one of these <b>profile URLs</b>:</p>
<ul>${users}</ul>
<p><code>mario</code> and <code>gone</code> are Mastodon-style accounts: no ActivityPub API, so the app signs in through the Mastodon API instead.</p>
<p>Or enter <code>alice@${PUBLIC_HOST}</code> to see the WebFinger fallback (the mock has no WebFinger on port 443).</p>
<h2>Open the app</h2><ul>${links}</ul>
<h2>Tools</h2><ul>
<li><a href="/_dev/activities">Received activities (JSON)</a></li>
<li><form method=post action="/_dev/api-off"><button>${flags.apiOff ? "API is OFF: turn on" : "API is on: turn off"}</button></form><small>Simulates a server without the ActivityPub API.</small></li>
<li><form method=post action="/_dev/reset"><button>Reset server state</button></form></li>
<li><a href="/docs/ux/mocks.html">UX mocks</a></li></ul>
<p><small>Response delay: ${DELAY_MS} ms (set DELAY_MS). Clear the app's saved accounts by removing them in the app or clearing site data.</small></p>`,
  );
}

function authorizePage(url) {
  const q = url.searchParams;
  // The ActivityPub API's sign-in (the page's own client document) needs a token that can be renewed,
  // which the Mastodon-style accounts don't get.
  const activityPub = q.get("client_id")?.endsWith("client.json");
  const options = Object.entries(USERS)
    .filter(([, user]) => !(activityPub && user.kind === "mastodon"))
    .map(([name]) => {
      const selected = name === hint.signingIn ? " selected" : "";
      return `<option value="${name}"${selected}>${name}</option>`;
    })
    .join("");
  const hidden = [
    "client_id",
    "redirect_uri",
    "state",
    "code_challenge",
    "code_challenge_method",
    "scope",
    "response_type",
  ]
    .map((key) => `<input type=hidden name="${key}" value="${esc(q.get(key) ?? "")}">`)
    .join("");
  return page(
    "Authorize",
    `<h1>Authorize FediTap</h1>
<p><code>${esc(q.get("client_id"))}</code> wants to act on your behalf.</p>
<p>Scope: <span class=tag>${esc(q.get("scope"))}</span></p>
<form method=post action="/oauth/decision">${hidden}
<p><label>Sign in as <select name=user>${options}</select></label></p>
<button class=primary name=decision value=approve>Authorize</button>
<button name=decision value=deny>Deny</button></form>
<p><small>Mock server page. Pick the account that approves the request.</small></p>`,
  );
}

// ---- Mastodon API ----------------------------------------------------------

const isLocal = (name) => Boolean(USERS[name]);

function mastoAccount(name, { self = false } = {}) {
  const author = AUTHORS[name];
  return {
    // Only an account's own record carries its settings.
    ...(self && USERS[name]?.privacy ? { source: { privacy: USERS[name].privacy } } : {}),
    id: name,
    username: name,
    // Accounts of the home server have no host in `acct`, remote ones do.
    acct: isLocal(name) ? name : `${name}@social.example`,
    uri: author.id,
    url: isLocal(name) ? author.id : `https://social.example/@${name}`,
    display_name: author.name,
    avatar_static: photoOf(name) ?? `${ORIGIN}/avatars/original/missing.png`,
    note: author.summary ? `<p>${author.summary}</p>` : "",
  };
}

function mastoStatus(key) {
  const note = NOTES[key];
  return {
    id: String(1000 + Number(key)),
    uri: `${ORIGIN}/notes/${key}`,
    url: `https://social.example/@${note.author}/${key}`,
    created_at: "2026-11-17T09:30:00Z",
    visibility: note.visibility ?? "public",
    spoiler_text: "",
    content: note.content,
    account: mastoAccount(note.author),
  };
}

function mastoSearch(q) {
  const result = { accounts: [], statuses: [], hashtags: [] };
  const alias = TARGET_ALIASES[q];
  const note =
    alias?.type === "note" ? alias.key : new RegExp(`^${ORIGIN}/notes/(\\d+)$`).exec(q)?.[1];
  if (note && NOTES[note]) result.statuses.push(mastoStatus(note));
  const actor =
    alias?.type === "actor" ? alias.key : new RegExp(`^${ORIGIN}/users/([a-z]+)$`).exec(q)?.[1];
  if (actor && AUTHORS[actor]) result.accounts.push(mastoAccount(actor));
  // A name to look for, not an address: whoever's user name or name contains it.
  const needle = q.toLowerCase();
  if (needle.length >= 2 && !needle.includes("/")) {
    for (const name of Object.keys(AUTHORS)) {
      if (`${name} ${AUTHORS[name].name ?? ""}`.toLowerCase().includes(needle)) {
        result.accounts.push(mastoAccount(name));
      }
    }
  }
  return result;
}

// What the mock's Mastodon API limits in a post, published on its instance record and enforced on posting.
const LIMITS = {
  characters: 500,
  urlLength: 23,
  images: 4,
  imageBytes: 2 * 1024 * 1024,
  mimeTypes: ["image/png", "image/jpeg", "image/gif", "image/webp"],
};

/** Counted as Mastodon counts, written independently of the page: a link is 23, a mention its user name. */
function countPost(text) {
  const flat = text
    .trim()
    .replace(/https?:\/\/\S+/g, "x".repeat(LIMITS.urlLength))
    .replace(/(^|\s)@([A-Za-z0-9_.-]+)@[A-Za-z0-9.-]+/g, "$1@$2");
  // As a server that counts what is seen as one character: grapheme clusters, written here independently.
  return [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(flat)].length;
}

/** The Mastodon REST routes the app uses. Answers with `false` when the path is not one of them. */
async function mastodon(req, res, url) {
  const path = url.pathname;
  if (path === "/api/v1/instance") {
    return send(res, 200, { uri: PUBLIC_HOST, title: "Mock Mastodon", version: "4.3.0" });
  }
  if (path === "/api/v2/instance") {
    return send(res, 200, {
      domain: PUBLIC_HOST,
      title: "Mock Mastodon",
      version: "4.3.0",
      configuration: {
        statuses: {
          max_characters: LIMITS.characters,
          max_media_attachments: LIMITS.images,
          characters_reserved_per_url: LIMITS.urlLength,
        },
        media_attachments: {
          supported_mime_types: LIMITS.mimeTypes,
          image_size_limit: LIMITS.imageBytes,
        },
      },
    });
  }
  if (path === "/api/v1/apps" && req.method === "POST") {
    const form = new URLSearchParams(await readBody(req));
    const redirect = form.get("redirect_uris");
    if (!PAGES.has(redirect) || !form.get("scopes")) {
      return send(res, 422, { error: "Validation failed: Redirect URI is invalid" });
    }
    const client_id = random();
    const client_secret = random();
    apps.set(client_id, { secret: client_secret, redirect, scopes: form.get("scopes") });
    log("  app registered", form.get("client_name"), form.get("scopes"));
    return send(res, 200, {
      id: String(apps.size),
      name: form.get("client_name"),
      website: form.get("website"),
      redirect_uri: redirect,
      client_id,
      client_secret,
    });
  }

  const verify = path === "/api/v1/accounts/verify_credentials";
  const token = bearer(req, { allowGone: verify });
  if (!token) return send(res, 401, { error: "The access token is invalid" });
  await sleep(DELAY_MS);

  if (verify) return send(res, 200, mastoAccount(token.user, { self: true }));
  const listed = /^\/api\/v1\/accounts\/([a-z]+)\/statuses$/.exec(path);
  if (listed && AUTHORS[listed[1]]) {
    const max = Number(url.searchParams.get("max_id")) || Infinity;
    const statuses = Object.keys(NOTES)
      .filter((key) => NOTES[key].author === listed[1])
      .map((key) => mastoStatus(key))
      .sort((a, b) => Number(b.id) - Number(a.id))
      .filter((status) => Number(status.id) < max);
    return send(res, 200, statuses.slice(0, Number(url.searchParams.get("limit")) || 20));
  }
  if (path === "/api/v2/search") {
    return send(res, 200, mastoSearch(url.searchParams.get("q") || ""));
  }
  if (path === "/api/v2/media" && req.method === "POST") {
    // A multipart body, read only for the file's name and description (the bytes are not kept).
    const bytes = await readBytes(req);
    const body = bytes.toString("utf8");
    const field = (name) =>
      new RegExp(
        `name="${name}"(?:; filename="([^"]*)")?\\r\\n(?:Content-Type: [^\\r]*\\r\\n)?\\r\\n([^]*?)\\r\\n--`,
      ).exec(body);
    const file = field("file");
    const description = field("description")?.[2] ?? "";
    // As a server that checks what it is sent: too big, or not an image it knows.
    if (bytes.length > LIMITS.imageBytes + 2000) {
      return send(res, 422, { error: "Validation failed: File is too large" });
    }
    if (file?.[1]?.startsWith("bad")) {
      return send(res, 422, { error: "Validation failed: File content type is invalid" });
    }
    // A file named slow* is processed in the background: 202 now, 206 once, then 200.
    const slow = Boolean(file?.[1]?.startsWith("slow"));
    const media = { id: `m${media_uploads.size + 1}`, type: "image", description };
    media_uploads.set(media.id, { ...media, slow, polls: 0 });
    activities.push({ by: token.user, type: "Media", id: media.id, file: file?.[1], description });
    log("  media by", token.user, file?.[1]);
    return send(res, slow ? 202 : 200, media);
  }
  const polled = /^\/api\/v1\/media\/([^/]+)$/.exec(path);
  if (polled && req.method === "GET") {
    const media = media_uploads.get(polled[1]);
    if (!media) return send(res, 404, { error: "Record not found" });
    media.polls += 1;
    return send(res, media.slow && media.polls < 2 ? 206 : 200, { id: media.id });
  }
  if (path === "/api/v1/statuses" && req.method === "POST") {
    const form = new URLSearchParams(await readBody(req));
    const key = req.headers["idempotency-key"];
    if (key && posted.has(key)) return send(res, 200, posted.get(key));
    if (countPost(form.get("status") ?? "") > LIMITS.characters) {
      return send(res, 422, {
        error: `Validation failed: Text character limit of ${LIMITS.characters} exceeded`,
      });
    }
    const status = {
      id: String(2000 + activities.length),
      content: form.get("status"),
      visibility: form.get("visibility"),
      in_reply_to_id: form.get("in_reply_to_id"),
      language: form.get("language"),
      media_ids: form.getAll("media_ids[]"),
    };
    if (key) posted.set(key, status);
    activities.push({ by: token.user, type: "Status", ...status });
    log("  status by", token.user, status.visibility);
    return send(res, 200, status);
  }
  const action = /^\/api\/v1\/(statuses|accounts)\/([^/]+)\/(\w+)$/.exec(path);
  const kinds = {
    favourite: "Like",
    unfavourite: "Undo Like",
    reblog: "Announce",
    unreblog: "Undo Announce",
    follow: "Follow",
    unfollow: "Undo Follow",
    bookmark: "Bookmark",
    unbookmark: "Undo Bookmark",
  };
  if (action && req.method === "POST" && kinds[action[3]]) {
    activities.push({ by: token.user, type: kinds[action[3]], object: action[2] });
    log("  ", kinds[action[3]], action[2], "by", token.user);
    return send(res, 200, { id: action[2], following: action[3] === "follow", requested: false });
  }
  return send(res, 404, { error: "Record not found" });
}

// Resolves to true when the request was answered, false when it is not one of the mock's routes.
const ROUTES =
  /^\/(_dev(\/|$)|client\.json$|users\/|avatars\/|notes\/|oauth\/|api\/|proxy$|client-metadata\.json$|did(?::|%3A)|oauth\/atproto-|\.well-known\/oauth-protected-resource$|xrpc\/|v1\/extract$|profile\/|site\/|\.well-known\/(oauth-authorization-server|webfinger|atproto-did|site\.standard\.publication)$)/;

async function route(req, res) {
  const url = new URL(req.url, ORIGIN);
  const path = url.pathname;
  if (!ROUTES.test(path)) return false;
  log(req.method, path + url.search.slice(0, 80));
  if (req.method === "OPTIONS") return send(res, 204, "");

  // Dev tools
  if (path === "/_dev" || path === "/_dev/")
    return send(res, 200, devIndex(), "text/html; charset=utf-8");
  if (path === "/_dev/activities") return send(res, 200, activities);
  if (path === "/_dev/reset" && req.method === "POST") {
    for (const store of [
      codes,
      accessTokens,
      refreshTokens,
      flakyIssued,
      apps,
      posted,
      media_uploads,
    ])
      store.clear();
    activities.length = 0;
    resetAtproto();
    flags.apiOff = false;
    flags.cimd = false;
    return send(res, 303, "", "text/plain", { Location: "/_dev/" });
  }

  // Client identity matches whatever origin this server runs on.
  if (path === "/client.json") {
    return send(res, 200, {
      client_id: `${ORIGIN}/client.json`,
      client_name: "FediTap (dev)",
      client_uri: `${ORIGIN}/`,
      redirect_uris: [`${ORIGIN}/`],
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      token_endpoint_auth_method: "none",
      scope: "read write",
    });
  }

  const avatar = /^\/avatars\/([a-z]+)\.svg$/.exec(path)?.[1];
  if (avatar) {
    return PHOTOS.has(avatar)
      ? send(res, 200, avatarSvg(avatar), "image/svg+xml")
      : send(res, 404, { error: "not_found" });
  }

  // ActivityPub actors
  const userMatch = /^\/users\/([a-z]+)$/.exec(path);
  if (userMatch && AUTHORS[userMatch[1]]) {
    hint.fetched = userMatch[1];
    return send(
      res,
      200,
      actorObject(userMatch[1], { forLogin: Boolean(USERS[userMatch[1]]) }),
      `application/activity+json`,
    );
  }

  // Metadata that advertises client metadata documents, as the ActivityPub API does: a server named
  // alone then signs in through the ActivityPub API, whoever the token response names.
  if (path === "/_dev/cimd" && req.method === "POST") {
    flags.cimd = !flags.cimd;
    return send(res, 303, "", "text/plain", { Location: "/_dev/" });
  }

  if (path === "/_dev/api-off" && req.method === "POST") {
    flags.apiOff = !flags.apiOff;
    return send(res, 303, "", "text/plain", { Location: "/_dev/" });
  }

  // Bluesky's public AppView and a WordPress site with the ATmosphere plugin (tools/mock-atproto.js).
  if (await atproto(req, res, url, { send, origin: ORIGIN, readBody, readBytes })) return true;
  if (site(req, res, url, { send, origin: ORIGIN, note: (id) => resolveTarget(id) })) return true;

  // WebFinger: an ActivityPub server offers every FEP-3b86 intent; a Mastodon server offers a
  // compose screen (no {inReplyTo}, so it cannot open a reply) and a way to open an address.
  if (path === "/.well-known/webfinger") {
    const name = /^acct:([a-z]+)@/.exec(url.searchParams.get("resource") ?? "")?.[1];
    const self = { rel: "self", type: "application/activity+json", href: actorId(name) };
    if (Object.hasOwn(AUTHORS, name) && !Object.hasOwn(USERS, name)) {
      return send(
        res,
        200,
        { subject: `acct:${name}@${PUBLIC_HOST}`, links: [self] },
        "application/jrd+json",
      );
    }
    if (!Object.hasOwn(USERS, name)) return send(res, 404, { error: "not_found" });
    const fep = (intent, template) => ({ rel: `https://w3id.org/fep/3b86/${intent}`, template });
    const open = `${ORIGIN}/interactions?uri={object}`;
    const links =
      USERS[name].kind === "mastodon"
        ? [fep("Create", `${ORIGIN}/share?text={content}`), fep("Object", open)]
        : [
            fep("Create", `${ORIGIN}/interactions?uri={inReplyTo}&intent=create`),
            fep("Like", `${ORIGIN}/interactions?uri={object}&intent=like`),
            fep("Announce", `${ORIGIN}/interactions?uri={object}&intent=announce`),
            fep("Follow", `${ORIGIN}/interactions?uri={object}&intent=follow`),
            fep("Object", open),
          ];
    return send(
      res,
      200,
      { subject: `acct:${name}@${PUBLIC_HOST}`, links: [self, ...links] },
      "application/jrd+json",
    );
  }

  if (path === "/.well-known/oauth-authorization-server") {
    if (flags.apiOff) return send(res, 404, { error: "not_found" });
    hint.signingIn = hint.fetched;
    hint.fetched = null;
    return send(res, 200, {
      issuer: ORIGIN,
      authorization_endpoint: `${ORIGIN}/oauth/authorize`,
      token_endpoint: `${ORIGIN}/oauth/token`,
      registration_endpoint: `${ORIGIN}/api/v1/apps`,
      scopes_supported: [
        "read",
        "write",
        "follow",
        "read:accounts",
        "read:search",
        "write:favourites",
        "write:statuses",
        "write:follows",
        "write:bookmarks",
        "write:media",
      ],
      authorization_response_iss_parameter_supported: true,
      client_id_metadata_document_supported: flags.cimd,
      code_challenge_methods_supported: ["S256"],
      grant_types_supported: ["authorization_code", "refresh_token", "client_credentials"],
    });
  }

  if (path.startsWith("/api/")) return mastodon(req, res, url);

  if (path === "/oauth/authorize")
    return send(res, 200, authorizePage(url), "text/html; charset=utf-8");

  if (path === "/oauth/decision" && req.method === "POST") {
    const form = new URLSearchParams(await readBody(req));
    const redirect = form.get("redirect_uri");
    const app = apps.get(form.get("client_id"));
    const known = app
      ? app.redirect === redirect
      : [...PAGES].some((base) => form.get("client_id") === `${base}client.json`);
    if (!PAGES.has(redirect) || !known) {
      return send(
        res,
        400,
        page("Error", "<p>Invalid client or redirect URI.</p>"),
        "text/html; charset=utf-8",
      );
    }
    const back = new URL(redirect);
    if (form.get("decision") !== "approve") {
      back.searchParams.set("error", "access_denied");
      back.searchParams.set("error_description", "The user denied the request.");
    } else {
      const code = random();
      codes.set(code, {
        user: form.get("user"),
        challenge: form.get("code_challenge"),
        redirect,
        client: form.get("client_id"),
        scope: form.get("scope"),
      });
      back.searchParams.set("code", code);
    }
    back.searchParams.set("state", form.get("state"));
    back.searchParams.set("iss", ORIGIN);
    return send(res, 302, "", "text/plain", { Location: back.href });
  }

  if (path === "/oauth/token" && req.method === "POST") {
    await sleep(DELAY_MS);
    const form = new URLSearchParams(await readBody(req));
    const grant = form.get("grant_type");
    // A token for a registered app alone: how a page asks whether the server still knows its app.
    if (grant === "client_credentials") {
      const app = apps.get(form.get("client_id"));
      if (!app || app.secret !== form.get("client_secret")) {
        return send(res, 401, { error: "invalid_client", error_description: "Unknown client." });
      }
      const registeredScopes = app.scopes.split(" ");
      if (!(form.get("scope") ?? "").split(" ").every((s) => registeredScopes.includes(s))) {
        return send(res, 400, { error: "invalid_scope" });
      }
      return send(res, 200, { access_token: random(), token_type: "Bearer" });
    }
    if (grant === "authorization_code") {
      const entry = codes.get(form.get("code"));
      codes.delete(form.get("code"));
      const challenge = createHash("sha256")
        .update(form.get("code_verifier") || "")
        .digest("base64url");
      if (!entry || entry.challenge !== challenge || entry.redirect !== form.get("redirect_uri")) {
        return send(res, 400, {
          error: "invalid_grant",
          error_description: "Bad code or PKCE verifier.",
        });
      }
      const app = apps.get(entry.client);
      if (app && app.secret !== form.get("client_secret")) {
        return send(res, 401, { error: "invalid_client", error_description: "Bad client secret." });
      }
      if (USERS[entry.user].kind === "mastodon") {
        return send(res, 200, issueTokens(entry.user, entry.scope));
      }
      const shown = USERS[entry.user].quirk === "mismatch" ? "shorty" : entry.user;
      return send(res, 200, { ...issueTokens(entry.user), activitypub_actor_id: actorId(shown) });
    }
    if (grant === "refresh_token") {
      const user = refreshTokens.get(form.get("refresh_token"));
      if (!user || USERS[user].quirk === "revoked") {
        return send(res, 400, {
          error: "invalid_grant",
          error_description: "The refresh token was revoked.",
        });
      }
      refreshTokens.delete(form.get("refresh_token"));
      return send(res, 200, issueTokens(user));
    }
    return send(res, 400, { error: "unsupported_grant_type" });
  }

  if (path === "/proxy" && req.method === "POST") {
    await sleep(DELAY_MS);
    if (!bearer(req)) return send(res, 401, { error: "invalid_token" });
    const id = new URLSearchParams(await readBody(req)).get("id");
    const object = resolveTarget(id);
    return object
      ? send(res, 200, object, "application/activity+json")
      : send(res, 404, { error: "not_found" });
  }

  // A post or profile read without an account, as real servers answer it (the preview before sign-in).
  if (req.method === "GET" && /^\/(notes|users)\//.test(path)) {
    const object = resolveTarget(`${ORIGIN}${path}`);
    return object
      ? send(res, 200, object, "application/activity+json")
      : send(res, 404, { error: "not_found" });
  }

  const outbox = /^\/users\/([a-z]+)\/outbox$/.exec(path);
  if (outbox && req.method === "POST") {
    await sleep(DELAY_MS);
    const token = bearer(req);
    if (!token) return send(res, 401, { error: "invalid_token" });
    const activity = JSON.parse((await readBody(req)) || "null");
    // As strict as a server that doesn't fill the actor in from the token.
    if (activity?.actor !== actorId(token.user)) return send(res, 400, { error: "bad_actor" });
    const id = `${ORIGIN}/activities/${activities.length + 1}`;
    activities.push({ id, by: token.user, ...activity });
    log("  activity", activity.type, "by", token.user);
    // No Location: a page on another origin can't read it from WordPress, only the stored activity.
    return send(res, 201, { ...activity, id }, "application/activity+json");
  }

  return false;
}

// ---- TLS ------------------------------------------------------------------

export function certificate() {
  const dir = join(ROOT, ".local", "dev-certs");
  const cert = join(dir, "localhost.pem");
  const key = join(dir, "localhost-key.pem");
  if (!existsSync(cert)) {
    mkdirSync(dir, { recursive: true });
    try {
      execFileSync(
        "mkcert",
        [
          "-cert-file",
          cert,
          "-key-file",
          key,
          ...new Set([PUBLIC_HOST, "localhost", "127.0.0.1", "::1"]),
        ],
        { stdio: "ignore" },
      );
    } catch {
      console.error(
        "mkcert not found or failed; using a self-signed certificate. Your browser will warn about it.",
      );
      execFileSync(
        "openssl",
        [
          "req",
          "-x509",
          "-newkey",
          "rsa:2048",
          "-nodes",
          "-days",
          "30",
          "-keyout",
          key,
          "-out",
          cert,
          "-subj",
          "/CN=localhost",
          "-addext",
          "subjectAltName=DNS:localhost,IP:127.0.0.1",
        ],
        { stdio: "ignore" },
      );
    }
  }
  return { cert: readFileSync(cert), key: readFileSync(key) };
}

/** Vite plugin: answers the mock's routes first and leaves everything else to Vite. */
export function mockServer() {
  const middleware = (req, res, next) => {
    route(req, res)
      .then((handled) => {
        if (handled === false) next();
      })
      .catch((error) => {
        log("error", error);
        send(res, 500, { error: "server_error" });
      });
  };
  return {
    name: "feditap-mock-server",
    configureServer(server) {
      server.middlewares.use(middleware);
      mockRelay(server.httpServer, DELAY_MS);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
      mockRelay(server.httpServer, DELAY_MS);
    },
  };
}
