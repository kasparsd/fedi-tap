# Friendlier composer (2026-12-01)

The composer for new posts and replies became one writing box (text, images, Add images and the length) with Visibility and Language rows under it, chosen and refined by the owner on [mocks](../research/composer-mocks.html). The old text field was one line tall because `field-sizing: content` ignores `rows`. The behaviour is in [development.md](../development.md#tabs-and-composers) and the screen in [components.md](../ux/components.md).

Owner's decisions: no language by default; visibility starts as last used, else Public, instead of the account's server setting; no help text under Visibility; a reply gets the same form, with a Visibility select that never goes wider than the post, and its button says Post. The reply is headed "Your reply". The React and Post tabs lost their icons.

## Validation

- `npm run validate`: passed.
- `npm run e2e` (all four projects, Chromium): 122 passed.
- Looked at the new post and the reply against the mock server at 390 and 320 px, light and dark, with and without image upload; no horizontal scrolling and no console errors.
- README screens `post`, `reply` and `done` retaken.

## Not verified

- No real server, no phone, no screen reader, no Safari or Firefox. The writing box's focus ring relies on `:has()`.
