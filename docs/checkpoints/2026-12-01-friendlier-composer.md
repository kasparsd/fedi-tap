# Friendlier composer (2026-12-01)

The composer for new posts and replies became one writing box (text, images, Add images and the length) with Visibility and Language rows under it, chosen and refined by the owner on [mocks](../research/composer-mocks.html). The old text field was one line tall because `field-sizing: content` ignores `rows`. The behaviour is in [development.md](../development.md#tabs-and-composers) and the screen in [components.md](../ux/components.md).

Owner's decisions: no language by default; visibility starts as last used, else Public, instead of the account's server setting; no help text under Visibility; a reply gets the same form, with a Visibility select that never goes wider than the post, and its button says Post. The reply is headed "Your reply". The React and Post tabs lost their icons. Images can also be pasted into either form.

A review of the first version led to these changes: a visibility is never widened for an account that can't send it (the person is asked instead); a chosen visibility and language survive a reload; what is said about images sits under the writing box and leaves a failed send's warning in place; the settings rows wrap where a label and its select don't fit.

At the owner's request, an image over the server's size is now kept and can be resized in the browser, and notices in the page use the standard card. Sending a reply now returns focus to Reply instead of Like.

## Validation

- `npm run validate`: passed (215 unit tests).
- `npm run e2e` (all four projects, Chromium): 130 passed.
- Looked at the new post and the reply against the mock server at 390 and 320 px, light and dark, with and without image upload.
- The owner tried it on an iPhone over the local network: an oversized photo was refused with the line under the writing box.
- Looked at the "Image too large" card, the resized notice and a status notice in dark mode at 390 px.
- README screens `post`, `reply` and `done` retaken, `post` and `reply` again after the last changes.

## Not verified

- No real server, no screen reader, no desktop Safari or Firefox. Resizing hasn't been tried on a phone, with a real photo's orientation, or with a very large one. The writing box's focus ring relies on `:has()`.
