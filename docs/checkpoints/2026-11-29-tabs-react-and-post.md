# Tabs: React and Post (2026-11-29)

The first composer (see [the earlier checkpoint](2026-11-29-bookmark-and-compose.md)) was a bottom sheet opened by a "New post" button. It is now two tabs, React and Post, with the composer inline. The behaviour is in [development.md](../development.md#tabs-and-composers) and the look in [components.md](../ux/components.md). The design was mocked first: [compose-action-mocks.html](../research/compose-action-mocks.html).

## Validation

- `npm run validate`, and `npm run e2e` (all four projects, Chromium): the existing tests were rewritten from a modal sheet to an inline form, and new ones cover the tabs (roles, the pressed look against the other tab, arrows, Home and End, the roving tab index, the remembered tab, `?tab=post`, a shared link opening React, drafts and the post surviving a switch, the page title), the Post tab, the bridge from a link that isn't a Fediverse post (ActivityPub and Mastodon API), images, and both drafts surviving an expired session.
- Looked at both tabs, light and dark, at 390 px wide against the mock. Found and fixed there: the hover rule hid the selected look, and the language select used a smaller font than the buttons.
- A reply form that is part of the page: no `dialog` is open, and the post and the link field stay usable.

## Not verified

Same as before: no real server (Bookmark, image upload, language) and no phone with VoiceOver or TalkBack on the tabs. The README screenshots are from before the tabs; retake them with `node tools/screenshots/capture.js`.
