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

- **Long-form web pages link to their atproto record, as they link to ActivityPub.** The standard.site lexicons (`site.standard.publication` and `site.standard.document`) are what WordPress plugins publish for atproto. A page advertises its record with `<link rel="site.standard.document" href="at://…">` in its head, and a publication also answers at `/.well-known/site.standard.publication`. This is the atproto counterpart of `rel="alternate" type="application/activity+json"`. Unconfirmed against the plugins' own source: the exact markup the Automattic ATmosphere plugin emits (its 1.1.0 notes mention a `site.standard.publication` link on the front page and on posts), and whether it serves the well-known address. Read it before building on it.

## Todos

- [x] `parseAtLink`, `atIdentifier` and unit tests
- [x] `previewAtLink` (profile and post from the public AppView) and unit tests
- [x] Preview of a Bluesky link before sign-in
- [ ] Check the preview on the deployed page with a real post (owner)
- [ ] Neutral account identity (see the decision above), with the Mastodon and ActivityPub backends moved onto it
- [ ] `public/client-metadata.json` and the sign-in with `@atproto/oauth-client-browser` (handle, PDS or `bsky.social`); the CSP and Trusted Types allow it, and the bundle size is checked
- [ ] `resolve` after sign-in (the same read, with the account's own view, so a blocked or muted author is shown as such)
- [ ] `act`: like, repost, follow, and undo
- [ ] `compose`: new post, reply, facets, images, language (`langs`)
- [ ] Bookmarks (`app.bsky.bookmark.createBookmark`), once the lexicon is stable
- [ ] `outbox`: `app.bsky.feed.getAuthorFeed`
- [ ] Open a blog post that links its atproto document: read the page's `rel="site.standard.document"` link (a page fetch, so CORS decides whether the browser can; ActivityPub's `openLink` fallback has the same limit), then read that `at://` record. Check the markup against the ATmosphere and Wireservice plugins first
- [ ] Other web clients' addresses (the host list in `link.js`), and `web+` links
- [ ] Mock server routes for the e2e tests, README row and `docs/development.md` section
