---
title: Reply payload verification (2026-12-02)
description: ActivityPub payload tests verify that content and contentMap contain only the written text, formatted as escaped HTML; the reply keeps inReplyTo, addressing, and a separate Mention tag.
---

# Reply payload verification (2026-12-02)

- ActivityPub payload tests verify that `content` and `contentMap` contain only the written text, formatted as escaped HTML; the reply keeps `inReplyTo`, addressing, and a separate `Mention` tag.
- Mastodon payload tests cover public, unlisted, followers-only and direct replies. Browser tests cover the outgoing payloads and the character counter when switching to followers-only.
- Checked upstream [Mastodon delivery rules](https://github.com/mastodon/mastodon/blob/main/app/lib/status_reach_finder.rb) and [mention parsing](https://github.com/mastodon/mastodon/blob/main/app/services/process_mentions_service.rb). Live federation and notification behavior were not tested.
- All 221 unit tests and six focused Chromium tests passed. Biome on changed code, Svelte diagnostics, production build and build checks passed.
