---
title: Nostr
description: Read-only previews of Nostr links now, and what signing in would take.
---

# Nostr

Goal: open a Nostr post or profile and like, repost, reply, follow or write a post with your own Nostr key, with the same buttons as on the Fediverse and Bluesky. Status: the preview with no account is built (2026-12-23); signing in and actions are not.

## Findings

It fits as a fourth backend in `apps/fedi-tap/src/lib/nostr/`, registered in `backend.js` with a sign-in flow in `signin.js`. There is no FediTap backend to add: the browser talks to relays over WebSocket.

What has to change outside the new folder:

- **Sign-in flows assume a redirect** (`begin` returns a URL, `finish` reads callback parameters). A browser extension (NIP-07) answers in place, and remote signing (NIP-46) shows a `nostrconnect://` link and waits on a relay.
- **Account identity** is assumed to be an HTTPS address (`withAccount`, `forgetUnusedClient`). This is the open "neutral account identity" todo in [the atproto plan](atproto.md).
- **Names.** A NIP-05 name (`user@domain`) looks like a Fediverse handle. The preview shows the short `npub` instead, and verifies no names.

## Proposed decisions

- **Never accept an `nsec`.** Sign with NIP-07 or NIP-46 only. The app's origin is shared (see the [roadmap](../roadmap.md)), so a stored key would be exposed to every project on it.
- **Use `nostr-tools`** for encoding, signature checks, NIP-44 and NIP-46. Verify every event read from a relay.
- **Follow is the risky action.** The follow list (kind 3) is replaced as a whole, so publishing from a stale or missing copy erases it. Read the newest from the user's write relays and refuse to write if none is found. Bookmarks (kind 10003) work the same way.
- **Kinds.** Like: 7. Repost: 6 for a note, 16 otherwise. Reply: 1 to a note, 1111 to anything else, including long-form posts (30023). Undo: a deletion request (kind 5), which relays and apps may ignore, so the interface must not promise removal.
- **Relays** come from the user's relay list (NIP-65), plus hints in the link. Publish to the user's write relays and the mentioned people's read relays.
- **Discovery.** NIP-19 codes in `nostr:` links and web client addresses, NIP-05 names, and `<link rel="alternate" href="nostr:…">` in a page head (NIP-21, draft).

## Todos

- [x] Preview a Nostr link with no account (decode, fetch from relays, verify, show)
- [x] Mock relay for unit and end-to-end tests
- [ ] Try a shared Nostr link on a phone (owner)
- [ ] Sign in with NIP-07
- [ ] Sign in with NIP-46, and try it on iPhone with a signer app (the page may be suspended while the signer is open)
- [ ] Like, repost, reply, new post
- [ ] Follow, with the list protections above
- [ ] Mock signer, and relay writes, for tests
- [ ] Later: undo, bookmarks, images (needs a media host), page head discovery

## Sources

NIPs [07](https://github.com/nostr-protocol/nips/blob/master/07.md), [10](https://github.com/nostr-protocol/nips/blob/master/10.md), [18](https://github.com/nostr-protocol/nips/blob/master/18.md), [21](https://github.com/nostr-protocol/nips/blob/master/21.md), [22](https://github.com/nostr-protocol/nips/blob/master/22.md), [25](https://github.com/nostr-protocol/nips/blob/master/25.md), [46](https://github.com/nostr-protocol/nips/blob/master/46.md) and [65](https://github.com/nostr-protocol/nips/blob/master/65.md), most marked draft. Signers on iPhone, from their own pages and not tried: [Nostash](https://github.com/tyiu/nostash) (NIP-07 in Safari) and [Clave](https://clave.casa/) (NIP-46).
