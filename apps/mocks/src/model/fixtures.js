// Made-up world for the mocks: servers, accounts and the things people share.
// Every name, handle and domain is invented (example-style domains only).

/**
 * @typedef {'fediverse'|'atproto'} Network
 *   The protocol family an account lives on. A shared link is resolved by each account through its own backend, so the
 *   same link can map to different objects per network, or to none ("Not available to this account").
 * @typedef {'like'|'repost'|'bookmark'|'reply'|'follow'} ActionName
 * @typedef {{
 *   actions: ActionName[], images: boolean, visibilities: string[], limit: number,
 *   counting: 'mastodon'|'plain'|'graphemes', mentionInReply?: boolean
 * }} Capabilities
 *   What an account's server can do, read from its discovery (never from a name check). Screens read only this: the
 *   action cards list `actions`, the composer uses `limit`, `counting`, `visibilities` (mastodon: links count 23, mentions
 *   the user name; graphemes: atproto's 300 graphemes, links and mentions as facets; plain: every character) and
 *   `mentionInReply` (false where a reply is threaded by reference, so no @name is prefilled).
 * @typedef {{ id: string, handle: string, server: string, name: string, network: Network, serverKind: string, hue: number, caps: Capabilities, acct?: string }} Account
 *   `acct` is how the account is written when it isn't `@handle@server` (an atproto handle is `@mira.pds.example`).
 * @typedef {{ name: string, handle: string, server: string, hue: number, locked?: boolean, bio?: string, acct?: string }} Author
 * @typedef {{ hue: number, scene: 'hills'|'sea'|'city'|'food'|'sky', alt: string }} Pic
 * @typedef {{
 *   id: string, kind: 'post'|'profile'|'article'|'failing'|'plain'|'remote', url: string, author?: Author, text?: string,
 *   on?: Network[], atUri?: string, page?: boolean, objects?: Partial<Record<Network, { label: string, acct: string, link: string }>>,
 *   time?: string, images?: Pic[], recent?: { text: string, time: string }[], title?: string, site?: string,
 *   byline?: string, creator?: string, selection?: string, summary?: string,
 *   resolution?: 'found-on-page'|'from-link'|'found-via-server'|'author-only'|'none'|'failed'
 * }} Target
 */

/** Servers offered as suggestions in the Connect screen. */
export const SERVERS = [
  { host: "pds.example", software: "Bluesky" },
  { host: "social.example", software: "Mastodon" },
  { host: "blog.example", software: "WordPress ActivityPub" },
  { host: "tiny.example", software: "GoToSocial" },
  { host: "pixel.example", software: "Mastodon" },
  { host: "garden.example", software: "Mastodon" },
];

/** Servers that exist but have no client API FediTap can use. */
export const UNSUPPORTED_SERVERS = ["legacy.example"];

/** @type {ActionName[]} */
const ALL = ["like", "repost", "bookmark", "reply", "follow"];
/** An ActivityPub client API server: no Bookmark. @type {ActionName[]} */
const NO_BOOKMARK = ["like", "repost", "reply", "follow"];

/** @type {Account[]} */
export const ACCOUNTS = [
  {
    id: "mira",
    handle: "mira",
    server: "social.example",
    name: "Mira Okafor",
    network: "fediverse",
    serverKind: "Mastodon",
    hue: 240,
    caps: { actions: ALL, images: true, visibilities: ["public", "unlisted", "followers", "direct"], limit: 500, counting: "mastodon" },
  },
  {
    id: "lumen",
    handle: "lumen",
    server: "blog.example",
    name: "Lumen Journal",
    network: "fediverse",
    serverKind: "WordPress",
    hue: 135,
    caps: { actions: NO_BOOKMARK, images: false, visibilities: ["public", "unlisted"], limit: 5000, counting: "plain" },
  },
  {
    id: "mira-tiny",
    handle: "mira",
    server: "tiny.example",
    name: "Mira Tiny",
    network: "fediverse",
    serverKind: "GoToSocial",
    hue: 25,
    caps: { actions: ALL, images: true, visibilities: ["public", "followers", "direct"], limit: 5000, counting: "mastodon" },
  },
];

/** The Bluesky account of the made-up world. Not in the default list: only the flows about it (and several accounts) add it. @type {Account} */
export const BLUESKY = {
  id: "mira-bsky",
  handle: "mira.pds.example",
  acct: "@mira.pds.example",
  server: "pds.example",
  name: "Mira Okafor",
  network: "atproto",
  serverKind: "Bluesky",
  hue: 215,
  caps: { actions: ["like", "repost", "reply", "follow"], images: true, visibilities: ["public"], limit: 300, counting: "graphemes", mentionInReply: false },
};

/** The consent page each kind of server shows (its own page, not FediTap's), and the address it signs in. */
export const CONSENT = {
  Mastodon: {
    accent: "#6364ff",
    items: ["Read your account and the posts you open", "Like, repost and bookmark posts", "Follow accounts", "Publish posts and replies"],
    fine: "You can revoke access at any time in your server’s settings.",
  },
  Bluesky: {
    accent: "#1185fe",
    items: ["Read your profile, follows and the posts you open", "Like, repost and follow", "Publish posts and replies, with pictures", "Act as your account until you revoke access"],
    fine: "FediTap asks for this on behalf of feditap.example. You can revoke access at any time in Settings › Privacy and Security › Connected Apps.",
  },
};

/** What each network is called in sentences. */
export const NETWORKS = {
  fediverse: { name: "the Fediverse", post: "Fediverse post", short: "Fediverse" },
  atproto: { name: "Bluesky", post: "Bluesky post", short: "Bluesky" },
};

/** How an author or account is written: `acct` when it has one, else `@handle@server`. @param {{ handle: string, server: string, acct?: string }} x */
export const addr = (x) => x.acct ?? `@${x.handle}@${x.server}`;

/** @type {Record<string, Target>} */
export const TARGETS = {
  post: {
    id: "post",
    kind: "post",
    url: "https://pixel.example/@noor/114820345",
    author: { name: "Noor Haddad", handle: "noor", server: "pixel.example", hue: 355 },
    text: "Finished the harbour trail this morning. The fog lifted right as we reached the lighthouse, and for ten minutes the whole bay was gold.",
    time: "2h",
    images: [],
    resolution: "found-on-page",
  },
  images: {
    id: "images",
    kind: "post",
    url: "https://photo.example/@tomas/114820991",
    author: { name: "Tomás Reyes", handle: "tomas", server: "photo.example", hue: 190 },
    text: "Three frames from the allotment this weekend. The first beans are finally in.",
    time: "5h",
    resolution: "found-via-server",
    images: [
      { hue: 135, scene: "hills", alt: "Rows of bean plants in a vegetable garden at sunrise." },
      { hue: 25, scene: "food", alt: "A wooden crate of freshly picked tomatoes." },
      { hue: 200, scene: "sky", alt: "A wide blue sky over a green allotment with small sheds." },
    ],
  },
  profile: {
    id: "profile",
    kind: "profile",
    resolution: "found-on-page",
    url: "https://garden.example/@ines",
    author: {
      name: "Inés Ferreira",
      handle: "ines",
      server: "garden.example",
      hue: 280,
      locked: true,
      bio: "Gardener and slow-web enthusiast. Posts about seeds, soil and small software.",
    },
    recent: [
      { text: "Sowed the first row of peas. Fingers crossed for the frost.", time: "1d" },
      { text: "Wrote up how I label seed packets with a label maker and a lot of patience.", time: "3d" },
      { text: "The compost heap has opinions about banana skins.", time: "6d" },
    ],
  },
  bsky: {
    id: "bsky",
    kind: "post",
    url: "https://bsky.app/profile/noor.pds.example/post/3kq7x2nvl5s2m",
    atUri: "at://did:plc:7nqk3vz2hdl6x4yb5wmtgr2a/app.bsky.feed.post/3kq7x2nvl5s2m",
    on: ["atproto"],
    author: { name: "Noor Haddad", handle: "noor.pds.example", acct: "@noor.pds.example", server: "pds.example", hue: 355 },
    text: "Finished the harbour trail this morning. The fog lifted right as we reached the lighthouse, and for ten minutes the whole bay was gold.",
    time: "2h",
    images: [],
    resolution: "from-link",
  },
  bskyProfile: {
    id: "bskyProfile",
    kind: "profile",
    url: "https://bsky.app/profile/kofi.pds.example",
    on: ["atproto"],
    resolution: "from-link",
    author: {
      name: "Kofi Mensah",
      handle: "kofi.pds.example",
      acct: "@kofi.pds.example",
      server: "pds.example",
      hue: 40,
      bio: "Maps, tide tables and small boats. Posts a photo of the harbour most mornings.",
    },
    recent: [
      { text: "Low tide at six. The causeway is open until a quarter past nine.", time: "3h" },
      { text: "New chart of the estuary is printed. It took four attempts to get the blue right.", time: "2d" },
      { text: "A heron stood on the pontoon for an hour and judged us all.", time: "5d" },
    ],
  },
  both: {
    id: "both",
    kind: "post",
    page: true,
    url: "https://field.example/2026/saving-seed-in-autumn",
    title: "Saving seed in autumn",
    site: "field.example",
    byline: "Field Notes",
    summary: "What to pick, how to dry it and why the labels matter more than the jars.",
    author: { name: "Field Notes", handle: "field", server: "field.example", hue: 135 },
    text: "New on the blog: saving seed in autumn. What to pick, how to dry it and why the labels matter more than the jars.",
    time: "1d",
    on: ["fediverse", "atproto"],
    objects: {
      fediverse: { label: "Fediverse post", acct: "@field@field.example", link: "https://field.example/@field/115002871" },
      atproto: { label: "Bluesky post", acct: "@field.example", link: "https://bsky.app/profile/field.example/post/3kr2m9wd4lc2q" },
    },
    resolution: "found-on-page",
  },
  blogBsky: {
    id: "blogBsky",
    kind: "post",
    page: true,
    url: "https://harbour.example/2026/the-fog-trail",
    title: "The fog trail",
    site: "harbour.example",
    byline: "Harbour Log",
    summary: "A morning walk to the lighthouse, with notes on where the path floods.",
    author: { name: "Harbour Log", handle: "harbour.example", acct: "@harbour.example", server: "harbour.example", hue: 200 },
    text: "The fog trail: a morning walk to the lighthouse, with notes on where the path floods.",
    time: "3d",
    on: ["atproto"],
    objects: { atproto: { label: "Bluesky post", acct: "@harbour.example", link: "https://bsky.app/profile/harbour.example/post/3kq9a5ztf2s2c" } },
    resolution: "found-on-page",
  },
  article: {
    id: "article",
    kind: "article",
    url: "https://notes.example/2026/the-case-for-slow-software",
    title: "The case for slow software",
    site: "notes.example",
    byline: "Priya Nair",
    creator: "@priya@social.example",
    resolution: "author-only",
    summary:
      "Software that waits for you is rarer than software that wants your attention. Here is what it takes to build the first kind.",
    selection: "Software that waits for you is rarer than software that wants your attention.",
  },
  plain: {
    id: "plain",
    kind: "plain",
    resolution: "none",
    url: "https://recipes.example/lentil-soup",
    title: "Red lentil soup in 25 minutes",
    site: "recipes.example",
    summary: "A weeknight soup with lemon and chilli oil.",
  },
  remote: {
    id: "remote",
    kind: "remote",
    url: "https://pixel.example/authorize_interaction?uri=https%3A%2F%2Fgarden.example%2F%40ines",
    author: { name: "Inés Ferreira", handle: "ines", server: "garden.example", hue: 280, locked: true },
    resolution: "found-on-page",
  },
  failing: {
    id: "failing",
    kind: "failing",
    resolution: "failed",
    url: "https://down.example/@sam/9921",
  },
};

/** Photos library items: a grid of generated pictures. */
export const PHOTOS = Array.from({ length: 18 }, (_, i) => ({
  id: i,
  hue: (i * 47 + 20) % 360,
  scene: /** @type {const} */ (["hills", "sea", "city", "food", "sky"])[i % 5],
  alt: "",
}));

export const VISIBILITIES = [
  { id: "public", label: "Public", hint: "Anyone can see it" },
  { id: "unlisted", label: "Quiet public", hint: "Not in public timelines" },
  { id: "followers", label: "Followers only", hint: "Only people who follow you" },
  { id: "direct", label: "Mentioned people only", hint: "Only people you mention" },
];

export const LANGUAGES = [
  { id: "en", label: "English" },
  { id: "lv", label: "Latviešu" },
  { id: "de", label: "Deutsch" },
  { id: "fr", label: "Français" },
  { id: "es", label: "Español" },
  { id: "ja", label: "日本語" },
];

export const REPO_URL = "github.com/feditap/fedi-tap";
export const WEB_APP = "feditap.example";
