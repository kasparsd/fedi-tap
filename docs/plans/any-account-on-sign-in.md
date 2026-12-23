---
title: Any account on sign-in, and no refetch when switching back
description: The address typed when connecting only finds the server; the server decides who signed in.
---

# Any account on sign-in, and no refetch when switching back

Goal: the address typed when connecting only finds the server; the server decides who signed in. Switching to an account that already loaded the open link reuses it.

## Decisions

- Adding an account accepts whichever account the server authorizes, as long as it lives on the server that was discovered (same origin). The saved account, its handle and its photo come from what the server says, not from what was typed.
- Reconnecting an expired account stays strict: the server must sign in as that same account, else "Wrong account". Otherwise a new account would be added and the expired one would stay stuck.
- Mastodon: `verify_credentials.uri` and `username`. ActivityPub: the actor named by the token response, fetched from its public profile.
- The resolved post carries the account's own server ids, so it is kept per account (the last link each account loaded) rather than shared. Switching reuses the entry when the link is unchanged. Opening a link always fetches.

## Todos

- [x] `reconnect` flag in the sign-in record, passed to `backend.complete` as `expectActor`
- [x] Mastodon and ActivityPub `complete` accept another same-server account
- [x] Per-account resolved cache used by `switchAccount`
- [x] Unit tests; mock-server `mismatch` user, e2e, docs/development.md
