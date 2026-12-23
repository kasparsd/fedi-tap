---
title: Integration tests (2026-12-23)
description: How the integration results were tested.
---

# Integration tests (2026-12-23)

Evidence for [integrations](../integrations.md).

- Live sites, signed out, in Chromium, FediTap built from `main` at `a9f76a7`. Links opened with a connected account were not tested.
- The record checks added afterwards (a record must lead back to the page) were run in Node against the live Leaflet, pckt, Offprint and Micro.blog links, reading the pages directly; all still resolved. GreenGale was not re-run.
- ActivityPub 9.6.0 and WebFinger 4.2.0: headers and tags only, with `curl`, on a clean WordPress 7.2. FediTap was not run against it.
- ATmosphere: from its source. No published post was available.
