---
title: Inline accounts checkpoint (2026-12-21)
description: Evidence for removing the account switcher: every connected account shows its own actions under the loaded post or profile, and the Post tab composes once for all of them.
---

# Inline accounts checkpoint (2026-12-21)

Evidence for removing the account switcher: every connected account shows its own actions under the loaded post or profile, and the Post tab composes once for all of them.
The rules now live in [`../ux/components.md`](../ux/components.md#header-and-accounts) and [`../development.md`](../development.md); the open work (per-account images, language and visibility, and threads) is in [`../plans/inline-accounts.md`](../plans/inline-accounts.md).
The native apps follow the same model (`docs/plans/native-apple-apps.md` on its own branch).

## Changed

- There is no current account. The header is the product mark and a Settings button (with a "!" when an account has to reconnect), which opens the Accounts dialog.
- Opening a link reads it as every usable account at once. The first answer draws the card; each account then has a fieldset of its own with its status (loading, failed with Try again, or ready), its actions, its reply form and its server links.
- A reply opens in the lane whose Reply was pressed and stays that account's: one open at a time, and each account keeps its own draft.
- `withAccount` holds its lock only to read or renew the token, so several accounts can work at once without spending a refresh token twice.
- The Post tab is one compose view (words, images, visibility, language) with the accounts below as opt-ins.
  Each account has the same writing box without upload, locked to the shared words while in sync; **Customize** unlocks it, **Keep in sync** goes back, **Sync** pulls the shared words in again and keeps the handles chosen for the account.
  A handle of another network is listed under the box ("Mention @x as") with a field for a handle, a link or plain text, **Find** (a people search through the account's backend) and **Keep as text**.
  A warning flag and a line per problem (past the limit, a handle still to choose) lead each account's lane.
- The standard notice card has a warning tone (`data-tone="warning"`).

## Screenshots

Made-up accounts on the local mock server, iPhone width, light mode.

| Two accounts, each with its own actions | A reply from one of them |
|:---:|:---:|
| ![Two accounts' rows of actions under one post](2026-12-21-inline-accounts/1-actions-two-accounts.png) | ![A reply form open in the second account's lane](2026-12-21-inline-accounts/2-reply-from-one-account.png) |

| Post tab, in sync | One account customized |
|:---:|:---:|
| ![The shared box, then a lane per account with a warning and a mention field](2026-12-21-inline-accounts/3-post-synced.png) | ![The first account's box unlocked, with Keep in sync](2026-12-21-inline-accounts/4-post-customized.png) |

| Finding the person on that network | Past one account's limit |
|:---:|:---:|
| ![The people search dialog with a result](2026-12-21-inline-accounts/5-find-person.png) | ![A warning notice and flags for the account the words are too long for](2026-12-21-inline-accounts/6-over-the-limit.png) |

## Evidence

Headless Chromium against the mock servers: Biome, `svelte-check`, 298 unit tests, the build and `npm run check` pass.
The end-to-end suite passed (180 of 181 in the full run); the one failure, a profile's Mention button sharing Reply's `data-action`, was fixed and its spec re-run.
After the later Post tab changes the `atproto` project, `compose.spec.js` and `accounts.spec.js` pass again; the other projects were not re-run after them.
New tests cover:

- Two accounts' own rows, independent likes, a reply in the pressed account's lane with a draft each, a reconnect card per account and an account added while a link is open.
- A cancelled slow link ending as "Cancelled." (an app bug the migration found).
- The Post tab with a Bluesky and a Fediverse account: locked boxes, replacing a handle for one account only, keeping it as text or a link, finding a person, customizing, syncing and keeping in sync with their confirmations, over-limit and flagged accounts.

## Not verified

- A real phone, VoiceOver and TalkBack, and the system's enlarged text, with several accounts (see the roadmap).
- Finding a person on a real Mastodon server (its search needs the account's token and may be limited) or the real Bluesky AppView; both are tried only against the mocks.
- Accounts whose lane cannot open a link another account can (a Bluesky account on a Fediverse post): the failed-lane row exists, but no test covers it yet.
- Per-account images, language and visibility, and threads are not built.
