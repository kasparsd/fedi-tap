---
title: Contextual mention verification (2026-12-02)
description: Evidence for offering @ Mention only where it applies.
---

# Contextual mention verification (2026-12-02)

- The [interactive prototype](../research/mention-toggle-mock.html) shows **@ Mention** next to **Add images** in a reply or profile-origin post, and no mention control in a standalone post.
- Unit tests cover toggling without changing the existing draft, exact handle matching, suppressing duplicate restricted Mastodon mentions, and ActivityPub addressing for a post opened from a profile.
- Browser tests cover the reply toggle, its notification and delivery hints, the standalone Post tab remaining independent, and sending a profile mention as a new post with a structured ActivityPub tag and no reply reference.
- Local verification: 225 unit tests and four focused Chromium tests passed. Live federation and notification behavior were not tested.
