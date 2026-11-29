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
- **Mention and link as toggles** in the composer (pressed look and a check mark), not typed into the
  text. The field holds only the person's words; on send the mention opens the post and the link closes it.
- **Images and language on one line.** ActivityPub says in one quiet line why there are no images.
- **"View post"** in the status line where the server returns the new post's address (Mastodon API).

## Todos

- [ ] Owner picks from the questions in the mocks
- [ ] Write row in `ActionButtons` and `ActionsPlaceholder`, a New post/Mention button in the empty and
      profile states, remove `NewPost.svelte`
- [ ] Mention and link toggles in `ComposeSheet`; assemble the text at send time; update `startingText`
- [ ] Tools row; ActivityPub no-images line
- [ ] "View post" from the Mastodon response's `url`
- [ ] Update e2e (`compose.spec.js`, `actions.spec.js` widths), `docs/ux/components.md`, `docs/development.md`
