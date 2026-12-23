---
title: Bookmark and composer (2026-11-29)
description: Bookmark on the Mastodon API, and one composer for replies and new posts, with images and a language.
---

# Bookmark and composer (2026-11-29)

Bookmark on the Mastodon API, and one composer for replies and new posts, with images and a language. The behaviour is in [development.md](../development.md#tabs-and-composers) and under [Mastodon API](../development.md#mastodon-api-srclibmastodon); the screens are in [components.md](../ux/components.md).

## Validation

- `npm run validate`: passed, with the new unit tests for the starting text and languages, Mastodon bookmark, upload, polling and `language`, and the ActivityPub new-post note.
- `npm run e2e` (all four projects, Chromium): 66 existing tests still pass with the composer ids renamed, and 15 new ones pass: bookmark and undo (Mastodon API only, not on a profile or an ActivityPub account), new post with no link, with an opened post, a profile and a typed link, language choice and memory, separate reply and post drafts, images with descriptions, the four-image limit, an image on a reply, and an image preview under the built page's Content Security Policy.
- Looked at the 2×2 action grid and the composer with an image at 390 px wide against the mock.

## Not verified

- **No real server.** Bookmark, `POST /api/v2/media` (the 202 and 206 processing path especially), `language` and `media_ids[]` rest on the Mastodon API documentation and the mock. Check on Mastodon and one of GoToSocial, Pleroma or Akkoma: bookmark and undo, a post with two images and descriptions, and the language shown on the post.
- An ActivityPub new post is checked against the mock only. Check it on a WordPress site: the post, its `contentMap`, and the mention.
- An account connected before `write:bookmarks write:media` was asked for gets the server's "outside the authorized scopes" refusal until it reconnects.
