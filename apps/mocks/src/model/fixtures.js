// Made-up world for the mocks: servers, accounts and the things people share.
// Every name, handle and domain is invented (example-style domains only).

/**
 * @typedef {'fediverse'|'atproto'} Network
 *   The protocol family an account lives on. A shared link is resolved by each account through its own backend, so the
 *   same link can map to different objects per network, or to none ("Not available to this account").
 * @typedef {'like'|'repost'|'bookmark'|'reply'|'follow'} ActionName
 * @typedef {{
 *   actions: ActionName[], images: boolean, visibilities: string[], limit: number,
 *   counting: 'mastodon'|'plain'|'graphemes'
 * }} Capabilities
 *   What an account's server can do, read from its discovery (never from a name check). Screens read only this: the
 *   action cards list `actions`, the composer uses `limit` and `counting` (mastodon: links count 23, mentions the user
 *   name; graphemes: atproto's 300 graphemes, links and mentions as facets; plain: every character).
 * @typedef {{ id: string, handle: string, server: string, name: string, network: Network, serverKind: string, hue: number, caps: Capabilities }} Account
 * @typedef {{ name: string, handle: string, server: string, hue: number, locked?: boolean, bio?: string }} Author
 * @typedef {{ hue: number, scene: 'hills'|'sea'|'city'|'food'|'sky', alt: string }} Pic
 * @typedef {{
 *   id: string, kind: 'post'|'profile'|'article'|'failing'|'plain'|'remote', url: string, author?: Author, text?: string,
 *   on?: Network[],
 *   time?: string, images?: Pic[], recent?: { text: string, time: string }[], title?: string, site?: string,
 *   byline?: string, creator?: string, selection?: string, summary?: string,
 *   resolution?: 'found-on-page'|'found-via-server'|'author-only'|'none'|'failed'
 * }} Target
 */

/** Servers offered as suggestions in the Connect screen. */
export const SERVERS = [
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
