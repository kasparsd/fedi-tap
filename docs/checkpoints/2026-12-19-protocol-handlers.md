---
title: web+ Fediverse links, 2026-12-19
description: FediTap accepts web+activitypub:, web+follow:, web+reply: and web+share: links; behaviour is described in development.md.
---

# `web+` Fediverse links, 2026-12-19

FediTap accepts `web+activitypub:`, `web+follow:`, `web+reply:` and `web+share:` links; behaviour is described in [development.md](../development.md).

## Verified

- Unit tests (236), Playwright (138, including a `web+reply:` link opening the composer), Svelte check, build, static checks and lint of `src`, `e2e`, `public` and `tools`.

## Not verified

- Registration in a real browser: the confirmation prompt, the manifest handlers of the installed app, and a clicked link arriving in FediTap.
