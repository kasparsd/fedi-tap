# Server-first sign-in with suggestions

Goal: connecting asks for just the server (`mastodon.social`), still accepts a full address (`@you@mastodon.social`) or a profile link, and suggests popular servers while typing.

## Decisions

- A bare domain or a front-page link is a server (`instanceOrigin`). The server's own sign-in page asks who is signing in, and the account that comes back is saved (see `any-account-on-sign-in.md`).
- A server by itself has no actor, so only a Mastodon-compatible API (`/api/v1/instance`) can go on from it. An ActivityPub-API server answers "Can't connect with just the server" and asks for the full address or a profile link.
- Suggestions come from `src/data/instances.json`, a hand-kept list of Mastodon-compatible servers, most popular first. The order is approximate: refresh it from a public directory (instances.social, joinmastodon.org) now and then. `src/lib/instances.js` filters it (prefixes before other matches, six at most) and a native `<datalist>` shows it, so the keyboard and screen reader behaviour is the browser's own. After `@you@` it completes the server part and keeps the username.
- Nothing about the typed text is sent anywhere for suggestions; the list ships with the page.

## Todos

- [x] `instanceOrigin`, `findInstance`, server-only `authorize`
- [x] `instances.json`, `suggest`, datalist in `SignInForm.svelte`
- [x] Unit and e2e tests
- [x] Docs
- [ ] Owner: review the seed list and its order
