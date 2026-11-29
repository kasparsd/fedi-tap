# Compose as an action

Goal: treat composing as another action on what is opened, like Like, Repost, Reply and Follow, instead of
the separate "New post" button added in [the first composer](../checkpoints/2026-11-29-bookmark-and-compose.md).
Mocks first: [compose-action-mocks.html](../research/compose-action-mocks.html). No code changes until the
owner has picked from the questions at the bottom of the mocks.

## Proposal (recommended options)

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

- [ ] Owner picks from the questions in the mocks
- [ ] Write row in `ActionButtons` and `ActionsPlaceholder`, a New post/Mention button in the empty and
      profile states, remove `NewPost.svelte`
- [ ] Replace `ComposeSheet` (a `Sheet`/`dialog`) with an inline `Composer` form under the Write row; focus, `aria-expanded`, Escape, scroll into view; drop `replyOpen`-style modal handling (`inert`, notices hidden behind the sheet)
- [ ] Mention and link toggles; assemble the text at send time; update `startingText`
- [ ] Tools row; ActivityPub no-images line
- [ ] "View post" from the Mastodon response's `url`
- [ ] Update e2e (`compose.spec.js`, `actions.spec.js` widths, the sheet tests in `guidance`, `sheets`, `session` and `csp` specs that assume a dialog), `docs/ux/components.md`, `docs/development.md`
