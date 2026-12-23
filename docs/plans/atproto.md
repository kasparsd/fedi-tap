---
title: Bluesky and other atproto servers
description: Open a Bluesky post or profile and like, repost, reply, follow or write a post from your own atproto account, with the same buttons as on the Fediverse.
---

# Bluesky and other atproto servers

Goal: open a Bluesky post or profile and like, repost, reply, follow or write a post from your own atproto account, with the same buttons as on the Fediverse. A new backend beside `activitypub` and `mastodon`, reached through `backendFor(account)`.

## Decisions

- **Read before sign-in comes first.** Bluesky's public AppView (`public.api.bsky.app`) answers posts and profiles with no account and allows any page to ask (`access-control-allow-origin: *`), so the pre-sign-in preview works without any sign-in work. `src/lib/atproto/` holds it: `link.js` reads a web client's profile and post pages (`bsky.app` only for now) and `at://` addresses; `read.js` returns the same target shape ActivityPub targets have, so `TargetCard` and `PreviewActions` need no change.
- **A post is found by the author's DID, not the handle.** The profile read gives the DID; the post is then asked for as `at://<did>/app.bsky.feed.post/<rkey>`, and the answer must name that DID as its author. A handle the AppView reports as `handle.invalid` is shown as the DID and never offered as a mention.
- **Target ids are `at://` addresses.** They are not HTTPS, so nothing may assume `new URL(id)` for an atproto target; `link` is the page to read it on. A target also carries `cid`: like and repost need it with the URI.
- **Sign-in uses the reference library, `@atproto/oauth-client-browser`**, not a hand-written client. atproto OAuth is PKCE plus PAR plus DPoP (a per-session key, a server nonce, and a proof for every request), and the library keeps the key non-extractable in IndexedDB. The client metadata is `public/client-metadata.json`, a second file beside `client.json`, because its shape differs (`dpop_bound_access_tokens`, `scope: "atproto transition:generic"`, an `application_type` of `web`).
- **The account store needs a protocol-neutral identity.** Today an account's key is its actor ID, an HTTPS address, and `withAccount`, `refreshProfile` and `valid` all take its origin as the account's server. An atproto account is a DID whose server (the PDS) can change. Decide the key (the DID) and replace "origin of the actor" with a backend-supplied check before the sign-in lands; the tokens stay in the library's store and `renew` becomes the library's refresh.
- **Visibility is public only.** `visibilities` returns `["public"]`. A reply needs `root` and `parent` references (`uri` and `cid`), read from the post it answers.
- **Posts are 300 graphemes**, counted like the Mastodon counter does, and links and mentions need facets (byte ranges in the UTF-8 text), built when the post is sent. Images go up as blobs, up to four, each with alt text.
- **Undo deletes the record.** Like, repost and follow each create a record; undoing deletes it by its record key, which the `act` result keeps.

- **Long-form web pages link to their atproto record, as they link to ActivityPub.** The Automattic ATmosphere WordPress plugin (read from its developer documentation, not its transformer source) publishes with OAuth (PKCE, PAR, DPoP, a per-site `private_key_jwt` key) through `com.atproto.repo.applyWrites`, and writes three kinds of record: `site.standard.publication` (one per site), `site.standard.document` (one per post, the long-form body, as HTML or another content format) and an `app.bsky.feed.post` companion with an external link card (optional, with a threadgate). A post page advertises them in its head: `<link rel="site.standard.document" href="at://did/site.standard.document/rkey">`, the same for `site.standard.publication` (on the front page the publication is the canonical one), `<meta name="at:canonical">` with the document and `<meta name="at:alternate">` with the Bluesky post. The site also serves `/.well-known/atproto-did` (the account's DID) and `/.well-known/site.standard.publication` (the publication's `at://` address). Bluesky replies, likes and reposts come back into WordPress as comments (the plugin polls `listNotifications` and `getPostThread`), and an approved WordPress comment from a signed-in role goes out as a Bluesky reply. So a blog post is two things at once: a web page with an atproto document, and a Bluesky post to act on. Not confirmed: the document's field names and rkey scheme (`tools/mock-atproto.js` guesses `title`, `path`, `site`, `textContent` and `bskyPostRef`), and the body of the well-known answer.
- **A page the browser may not read is looked up through cardyb (owner, 2026-12-22).** `cardyb.bsky.app/v1/extract` allows any page to call it and answers with the page's `at_tags` and the records it led to; it is Bluesky's own link card service, not a documented API. It is asked only when the browser's request for the page didn't get through. A document or publication it names is read from the author's server and must name the address. It tells Bluesky the whole link, which the README and "How it works" say. Trying the domain as a handle, or searching Bluesky for the link, stays rejected: both guess around the site.
- **A shared blog link acts on its Bluesky companion post.** Like, repost and reply on a page with `at:alternate` (or a `bskyPostRef` in its document) go to that `app.bsky.feed.post`, which is where the conversation is. The page's own link is kept as the target's `link`. A page with only the document link has no post to act on: it opens the author with a notice saying so (prototype, 2026-12-22; pckt, Offprint and GreenGale documents carry no `bskyPostRef`). A head tag counts only when its address is of the expected collection, because sites differ: Leaflet (checked on `lab.leaflet.pub`, 2026-12-21) puts its publication in `at:alternate`, so its post is found through the document's `bskyPostRef`. Leaflet also sends no CORS header, so the page can't be read from the browser at all.
- **Every integration is a folder, with no protocol branches outside it.** `backend.js` holds the list (`[atproto, activitypub, mastodon]`) and three lookups over it: `backendFor(account)`, `detect(found)` (each backend's `detects`) and `previewLink(href)` (the first backend whose `claims` matches). `state.svelte.js` and `signin.js` call those and name no protocol. Anything still protocol-shaped outside a backend folder is a defect to move in (known: `src/lib/discovery.js` and the sign-in's use of WebFinger are ActivityPub's, and `src/lib/signin.js` builds one redirect-based flow, which atproto will need to take over through a `backend.authorize` step instead of an `if`).

## Todos

- [x] `parseAtLink`, `atIdentifier` and unit tests
- [x] `previewAtLink` (profile and post from the public AppView) and unit tests
- [x] Preview of a Bluesky link before sign-in, through the backend list (`claims`, `preview`), and `detect` and the canonical-address fallback moved onto the same list
- [x] Sign-in is a list of flows (`signin.js`), the Fediverse's code moved into `src/lib/fediverse/flow.js`; atproto signs in from a handle with `@atproto/oauth-client-browser`, and its account is saved as `{ did, handle, avatar, actor }`
- [x] `act` (like, repost, follow), `undo`, `resolve`, `outbox`, `photo`, `valid`, and `previewPage` for blog posts that name their Bluesky post (`at:alternate`, or `bskyPostRef` of the document)
- [x] Mock server: authorization server, PAR, DPoP tokens, directory, `createRecord` and `deleteRecord`; an `atproto` Playwright project
- [ ] Check the preview on the deployed page with a real post (owner)
- [ ] Neutral account identity (see the decision above), with the Mastodon and ActivityPub backends moved onto it
- [ ] `resolve` with the account's own view, so a blocked or muted author is shown as such (it reads the public view today)
- [ ] Sign in from a PDS address (`https://bsky.social`), not only a handle or DID
- [ ] Check sign-in against real Bluesky (owner): the library, the page's address as `client_id` (the metadata must be served at it) and the CSP are tried only against the mock
- [x] `compose`: new post and reply (`root` and `parent`), facets for links, mentions and hashtags, images with descriptions through `uploadBlob`, language (`langs`); the counter uses the backend's `count`
- [ ] Image `aspectRatio`, `app.bsky.embed.external` link cards, threadgates and postgates, and a post of several parts for text over 300 graphemes
- [x] Sign-in, like and repost work against real Bluesky (owner, 2026-12-21)
- [x] A `bsky.app` link that a Fediverse server fails to load reads as another network's, without a retry (`addressNetwork`, and `unloaded` on the problem)
- [x] A post with no text shows the title of the link it shares
- [x] People are suggested while a mention is typed for a Bluesky account (`typeahead`, a `datalist` as on the server field, `MentionField.svelte`), and for a Mastodon account without resolving (`typing`)
- [x] Typing `@name` in a writing box suggests people from each network the words go to (`MentionTextarea.svelte`); ActivityPub accounts have no people search
- [ ] Check posting against real Bluesky (owner): facets, blob limits and the reply refs are tried only against the mock
- [ ] Bookmarks (`app.bsky.bookmark.createBookmark`), once the lexicon is stable
- [x] `outbox`: `app.bsky.feed.getAuthorFeed`, without reposts (tried against the mock only)
- [x] Mock server: the public AppView, record reads and an ATmosphere-style WordPress post (`tools/mock-atproto.js`); the e2e tests reach it through `VITE_ATPROTO_APPVIEW` and `VITE_ATPROTO_CLIENT_HOSTS`
- [x] The matrix of addresses (ActivityPub or atproto head tags, both, neither, a document with no Bluesky post, a front page, content negotiation, no CORS) as pages of the mock (`tools/mock-site.js`) and tests; `rel="alternate"` read for ActivityPub too
- [ ] Check blog posts against a real ATmosphere site (owner): the head tags, the document's `bskyPostRef` and CORS on the page. A page read is blocked by a site that doesn't allow this page to read it, as an ActivityPub link is
- [x] Mock server: `uploadBlob`
- [ ] Mock server: `applyWrites`
- [ ] Other web clients' addresses (the host list in `link.js`), and `web+` links
- [ ] Mock server routes for the e2e tests, README row and `docs/development.md` section
