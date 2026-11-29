# Compose as an action

Goal: treat composing as another action on what is opened, like Like, Repost, Reply and Follow, instead of
the separate "New post" button added in [the first composer](../checkpoints/2026-11-29-bookmark-and-compose.md).
Mocks first: [compose-action-mocks.html](../research/compose-action-mocks.html). No code changes until the
owner has picked from the questions at the bottom of the mocks.

## Latest direction: tabs above the link field

Two primary actions, drawn as real tabs (a row on a rule, the selected tab underlined in the accent colour)
directly under the header, above everything else. See the top of the mocks.

- **React** owns the link field, the loaded post or profile and its actions (Like, Repost, Reply, Bookmark;
  Follow in the byline). Reply opens the inline form under the actions.
- **New post** has no reference: no link field, no mention, no context. A text field, the visibility in words,
  images and language on one line, and Post. Always open, so no Cancel; the draft stays across tabs.
- **Dropped:** "Post about this", Mention, and the mention and link toggles. Reply covers mentioning the
  author; a link is pasted into the text.
- **Bridge (owner to confirm):** the not-a-Fediverse-post card gets "Write a post with this link", which
  switches to New post with the link as plain text.
- **Behaviour:** both panels stay in the page (hidden, not removed) so drafts and the loaded post survive;
  arrows, Home and End move between tabs and only the selected tab is in the tab order; the last tab is
  remembered, a link in the address opens React, `?tab=post` opens New post, and a second manifest shortcut
  "New post" points to it.
- **Costs:** one new component and its tests. Fallbacks: the React and Write rows below, or exclusive
  `<details name>`.

## Earlier proposal (rows), now the fallback

- **Two action rows by kind.** React: Like, Repost, Bookmark (toggles, three columns, undo by pressing
  again). Write: Reply and "Post about this" (openers of the composer, two columns, never pressed or
  locked, no undo). Each row is a `fieldset` with a hidden legend.
- **Compose needs no post**, so before a link is loaded the Write row alone shows "New post"; a profile
  shows "Mention {name}"; a post shows "Post about this". The standalone button goes.
- **Inline, not a sheet or a card.** Pressing an opener (Reply, Post about this, New post) opens the form in the page under the Write row: no `dialog`, no backdrop, no `inert` page, no box. The opener shows it is open (`aria-expanded`, drawn like a pressed toggle) and focus moves to the field. Reply and Post keep separate drafts and switch when the other opener is pressed; Cancel closes the form and keeps the draft. The post and the link field stay live: opening another link closes a reply and re-reads the toggles of a new post.
- **Mention and link as toggles** in the composer (pressed look and a check mark), not typed into the
  text. The field holds only the person's words; on send the mention opens the post and the link closes it.
- **Images and language on one line.** ActivityPub says in one quiet line why there are no images.
- **"View post"** in the status line where the server returns the new post's address (Mastodon API).

## Todos

- [ ] Owner confirms the bridge for shared web pages, the tab names and the tools row
- [ ] `Tabs` component (`role="tablist"`, roving `tabindex`, arrows/Home/End, `aria-selected`, panels kept
      `hidden`) and the two panels in `App.svelte`; the link field moves into React
- [ ] New post panel: always-open form, no Cancel; remove `NewPost.svelte`, `ComposeSheet`'s `Sheet`/`dialog`
      and the sheet-only handling (`inert`, notices behind the sheet); Reply opens the same form inline
- [ ] Remember the last tab, `?tab=post`, a second manifest shortcut; the bridge button on the problem card
- [ ] Tools row; ActivityPub no-images line; "View post" from the Mastodon response's `url`
- [ ] Update e2e (`compose.spec.js`, `actions.spec.js`, and the dialog-based tests in `guidance`, `sheets`,
      `session`, `csp`), `docs/ux/components.md`, `docs/development.md`
