# Alternates illustration

`fediverse.html`, with `src/fediverse/`, is a second page of the app, under the same content security policy and with no dependencies. It was checked in Chromium at 900 and 360 px wide: the source and destination rows scroll, loop and snap, playing steps the two rows in turn, in opposite directions, each row steps with its side buttons and the arrow keys, a mouse can drag a form onto the other row, the post and profile cards switch, nothing scrolls sideways on the page and the console is clean. It was not checked in Firefox or Safari, or with a screen reader.

The ActivityPub and RSS logos are from [Simple Icons](https://simpleicons.org/) (CC0). The other marks were drawn for this file.

The mappings were reviewed against `docs/discovery.md` and, for NIP-21, NIP-48, standard.site and RFC 4287, against fetched summaries. The WordPress, RSS, JSON Feed, WebFinger, microformats, `rel="me"` and Bluesky profile `website` details are from memory and have not been checked against their specifications.

Dark colours follow `prefers-color-scheme`. A link with `kind`, `from` or `to` opens that pair stopped, and the address bar follows the pair while nothing is playing.

The page was also opened from a production build served by `vite preview`, with no console errors.
