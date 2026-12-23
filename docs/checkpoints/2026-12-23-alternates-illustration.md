---
title: Alternates illustration
description: Checks of the Social Web illustration.
---

# Alternates illustration

`docs/social-web.html`, with `src/social-web/`, is a second page of the app, under the same content security policy and with no dependencies.

Checked in Chromium on a production build served by `vite preview`, at 320 to 900 px wide, with a clean console:

- The two rows scroll, loop and snap. Playing steps them in turn, in opposite directions. The side buttons and arrow keys step a row, and a mouse can drag a card onto the other row.
- Each row is one tab stop, and tabbing does not change the selection. The details bubble scrolls by keyboard and closes when focus leaves it.
- A link with `kind`, `from` or `to` opens that pair stopped. Dark colours follow `prefers-color-scheme`.
- With a 24 px default font size nothing is cut off or scrolls sideways. In forced colours the chosen options keep an outline.

It was reviewed against the guides in [Modern Web Guidance](https://github.com/GoogleChrome/modern-web-guidance-src). It was not checked in Firefox or Safari, on a touch device or with a screen reader.

The mappings were reviewed against `docs/discovery.md` and, for NIP-21, NIP-48, standard.site and RFC 4287, against fetched summaries. The WordPress, RSS, JSON Feed, WebFinger, microformats, `rel="me"` and Bluesky profile `website` details are from memory and have not been checked against their specifications.

The ActivityPub and RSS icons are from Simple Icons (CC0). The others were drawn for this page.
