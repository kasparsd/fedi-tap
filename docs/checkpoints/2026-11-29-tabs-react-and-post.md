---
title: Tabs: React and Post (2026-11-29)
description: Evidence for replacing the composer sheet with the React and Post tabs.
---

# Tabs: React and Post (2026-11-29)

The first composer (see [the earlier checkpoint](2026-11-29-bookmark-and-compose.md)) was a bottom sheet opened by a "New post" button. It is now two tabs, React and Post, with the composer inline. The behaviour is in [development.md](../development.md#tabs-and-composers) and the look in [components.md](../ux/components.md). The design was mocked first: [compose-action-mocks.html](../research/compose-action-mocks.html).

## Validation

- `npm run validate`, and `npm run e2e` (all four projects, Chromium): the existing tests were rewritten from a modal sheet to an inline form, and new ones cover the tabs (roles, the pressed look against the other tab, arrows, Home and End, the roving tab index, the remembered tab, `?tab=post`, a shared link opening React, drafts and the post surviving a switch, the page title), the Post tab, the bridge from a link that isn't a Fediverse post (ActivityPub and Mastodon API), images, and both drafts surviving an expired session.
- Looked at both tabs, light and dark, at 390 px wide against the mock. Found and fixed there: the hover rule hid the selected look, and the language select used a smaller font than the buttons.
- A reply form that is part of the page: no `dialog` is open, and the post and the link field stay usable.

## Not verified

Same as before: no real server (Bookmark, image upload, language) and no phone with VoiceOver or TalkBack on the tabs. The README screenshots are from before the tabs; retake them with `node tools/screenshots/capture.js`.

## Owner review, first fixes (2026-11-29)

A fresh reviewer, briefed as the product owner and given the code, not our conclusions, read the work and ran it against the mock. Fixed from its list: a retry after an unclear answer posted twice (the idempotency key was new on every send; it now lives on the draft); new posts were always public (a visibility select, starting from the account's own setting); the Post form didn't say which account would post; images were dropped silently when the account changed (now removed with a message, and not counted as a draft); drafts were lost on reload (now kept in `localStorage`, with a note about images); focus was lost after posting with a reply form open; Reply still said `aria-haspopup="dialog"`; and the docs still called the reply a sheet. The mock now has an account whose default is followers only, the account's `source.privacy`, and an image the server processes in the background (202, 206, 200), so the polling path has an end-to-end test. The rest of its list is in [the roadmap](../roadmap.md).

## Character counter and server limits (2026-11-29)

Done from the owner review's list: a counter driven by the server's own limits, images checked against them before sending, and the refused image named. Tested against the mock, which now publishes limits on `/api/v2/instance` and enforces them with its own, independently written count (a link is 23, a mention its user name; too many characters, an image over 2 MiB and a file named `bad*` are refused with the status codes and messages a Mastodon server gives): the counter and how it counts links and mentions, over the limit (the words, the disabled Post, the announcement), a reply counting its opening mention, no counter on ActivityPub, an oversize and a HEIC image refused by name, an image the server refuses named with the draft kept and a resend working, and the limits saved with the account. Unit tests cover the counting, reading the instance record (v2, the v1 fallback, junk, another origin, offline) and refreshing it.

Not verified: a real server's record. GoToSocial, Pleroma and Akkoma publish some of these fields under other shapes than Mastodon's; the reader accepts `max_toot_chars` and the `configuration` shape, and anything it can't read just means no counter.

## Tab style and select arrow (2026-11-29)

The folder tabs became a segmented pill: five styles were mocked ([tabs-style-mocks.html](../research/tabs-style-mocks.html)) and the owner chose B, the Apple-like pill. A first reading dropped its outer track (only the selected tab a pill); the owner said the track matters, and it is back: one track holds both tabs, and the selected one is a segment inside it with an accent ring, a bold label and a filled icon. The full-pill rounding was too much, so both use the app's standard radius (the inner one less the inset, so the corners run parallel). Looked at in light and dark at 390 px. The select's own arrow, which sat against the border, is hidden and a chevron drawn from gradients (no image, so the CSP is unchanged) sits well inside it, mirrored for right-to-left text.

## The account line, removed (2026-11-29)

The owner review asked the Post form to say which account would post, and it did ("As @me."). The owner pointed out that the account switcher is in the header directly above the tabs, so the line only repeated it: removed. A reply keeps "To {name}." The confirmation still names the account ("Posted as @me (public)."), which is the safety net if a draft was started under another account.

## Screenshots and a last audit (2026-11-29)

The README screens (`connect`, `actions`, `reply`, `done`) and the link-preview image were retaken from the mock with the tabs, and a new `post.png` shows the Post tab on a Mastodon-API account (who can see it, the counter, an image with its description). The capture script gained that screen, draws its sample picture with ImageMagick, and takes the preview as a phone (its scrollbar floats, so the three actions fit one row; with a desktop scrollbar they dropped to two columns). `og-image.svg` places the taller picture in the card. Audited the docs, code comments, tests and mocks for the sheet-era wording: the canonical docs, README, code and tests are current; the older UX mock `docs/ux/mocks.html` keeps its sheet-based reply flow with a dated note pointing to the current design; earlier dated checkpoints are evidence and are left as written. The roadmap lists only what is still open.

## Second review: owner and lead architect (2026-11-29)

A second fresh reviewer, briefed as product owner and lead architect with the pull request's diff and none of our conclusions, found three must-fix problems, each confirmed in the code before fixing: a reply to a public post went out public even for an account that keeps its posts to followers (a reply is now as narrow as the narrower of the post and the account's own setting, and the note says so); a restored post draft forgot the visibility chosen (now saved, restored when the account can send it, and kept across an account switch when allowed); and saved drafts could be erased when start-up ended early (a failed lookup, a failed reconnect), because the reply draft was only restored after a successful lookup and a flush followed regardless (a saved post draft is now put back before anything is looked up, a saved reply is held and stays in storage until its post opens, and nothing is written before the saved drafts have been read). Also fixed from its should-fix list: the idempotency key is saved with the draft so a resend after a reload can't post twice; drafts are cleared with the last account and on reset; images are re-checked against the new account's limits on a switch; and who can see a new post, and its default, now live in each backend (`visibilities(account)`, `defaultVisibility`) instead of in the state module. Tests: unit tests for the narrower-of rule and the addressing, and end-to-end tests with a followers-only account replying, a restored visibility, a start-up whose lookup fails, a start-up cut short, and removing the last account. The rest of its list is in [the roadmap](../roadmap.md).

## Copilot's review on the pull request (2026-11-29)

It reviewed the commit before the second reviewer's fixes. Four of its ten findings were already fixed there (the draft's visibility, the idempotency key, re-checking images when the account changes, drafts surviving an early end of start-up). The other six were checked against the code and fixed: a refreshed default visibility or limit now reaches an open composer even under a loaded post (the refresh counts them as a change, and a visibility already chosen in a draft is left alone); the select's own arrow comes back in forced-colors mode, where background images are dropped; "Not set" for the language is remembered instead of falling back to the browser's; characters are counted as grapheme clusters, as Mastodon counts them, in the page and in the mock; a page that changed no draft never writes, so a second tab can't erase what another saved; and the "Paste a link" shortcut opens React even when Post was the last tab. Each has a test.
