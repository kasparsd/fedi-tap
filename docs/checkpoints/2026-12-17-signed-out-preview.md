---
title: Signed-out preview of a shared link (2026-12-17)
description: Unit tests (previewTarget) and the e2e suite for sign-in, accounts and Mastodon pass against the mock server, which now answers a public GET of a post or profile.
---

# Signed-out preview of a shared link (2026-12-17)

- Unit tests (`previewTarget`) and the e2e suite for sign-in, accounts and Mastodon pass against the mock server, which now answers a public `GET` of a post or profile.
- Read live (from Node, so without the browser's CORS check): `https://www.manton.org/2026/12/15/heres-how-i-think-about.html` has no `<link rel="alternate">` for ActivityPub, answers `application/activity+json` only to `Accept`, and names itself `https://manton.org/…` (no `www`). Both it and its author send `access-control-allow-origin: *`. FediTap's own checks accept it, so a failure to open that link with an account comes from the account's server fetching it (its proxy or search), not from the page's validation.
- The deployed page's first preview failed in a real browser: the `Accept` with `profile="…"` is not CORS-safelisted, so Chromium sent a preflight, which manton.org answers with 404. A plain `Accept: application/activity+json` is a simple request and reads both the post and its author (checked from the deployed page's origin). The preview now sends that (`PUBLIC_ACCEPT`).
