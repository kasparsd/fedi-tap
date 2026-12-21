# FediTap icons

The FediTap mark is the ⁂ (three five-armed asterisks, one above two) in white on `#00a6f5`.
Its geometry lives in one place, `mark.js`, and everything else is generated from it.

## The mark

On a 512 grid: asterisk centres at (256, 182), (172, 322) and (340, 322).
Each has five arms, one pointing straight up and the others at 72° steps, 58 long to the middle of the round cap, 24 wide.
`MARK_SMALL` (arms 60 long, 40 wide) is used for toolbar and control glyphs, where the web weight would be a hairline at 16 to 32 px.

## What is generated where

`npm run icons` (Node, no dependencies) writes:

| File | What |
|---|---|
| `tools/icons/icon.svg` | The web icon source: white round-capped strokes on blue. Unchanged in look; `public/icon-*.png` and `apple-touch-icon.png` are rendered from it (see `docs/development.md`). |
| `tools/icons/glyph.svg` | The mark alone, black on transparent, arms as filled capsule paths (no strokes), for template use. |
| `apps/apple/Resources/AppIcon.icon/` | The Icon Composer document (`icon.json` and `Assets/top.svg`, `Assets/bottom.svg`) used by iOS, iPadOS and macOS. |
| `apps/apple/Resources/Glyphs/` | `toolbar.svg` (Safari toolbar template), the state variants `toolbar-accent`, `-badge-post`, `-badge-profile`, `-done`, `-error`, and `control.svg` (the Control Center "Write a post" control: the mark with a pencil). |
| `apps/mocks/public/icons/` | Copies of `glyph.svg` and the Glyphs for the mocks. |

`npm run icons:previews` (Playwright's Chromium; set `CHROMIUM_PATH` to use another) writes
`apps/mocks/public/icons/app-icon-{default,dark,clear-light,clear-dark,tinted-light,tinted-dark}-{1024,180}.png`.

**These PNGs are approximations.**
They draw the same layers with a squircle mask, a soft shadow, inner edge light and a sheen, so the mocks show each appearance, but they are not Apple's Liquid Glass.
On a Mac with Xcode 26, `python3 tools/icons/render-apple-icons.py` renders the real renditions with `ictool` from `AppIcon.icon` over the same filenames.
It cannot run on Linux.

Both generators are idempotent: running them twice leaves no diff (the preview PNGs may differ by a few bytes between Chromium versions).

## The app icon

- Canvas 1024. The mark is 700 wide (about 1.16× the web icon's proportion, still inside the safe area) and centred on its bounds.
- Two groups, so Liquid Glass gives depth: `Top` (the upper asterisk) and `Bottom` (the two lower ones). Each is one flat white filled layer with specular and a little translucency; the system adds the glass, shadow and mask.
- Background: a vertical gradient from `#2db8ff` to `#0092e0` (light), `#0f2433` to `#04090e` (dark, blue-tinted near black). Dark mode also softens the marks to pale blue.
- Tinted: the marks are greys (1.0 top, 0.85 bottom) and the system tints them. Clear looks use the same greys.
- `supported-platforms: squares: shared` makes one document serve iOS, iPadOS and macOS 26.

## Platform notes

- iOS, iPadOS and macOS 26 use the one `.icon`. Add it to the app target in Xcode 26 as the App Icon; no asset catalog is needed.
- macOS 26 masks the icon to the same rounded square as iOS, so there is no separate Mac artwork.
- Safari toolbar icons are templates: macOS and iOS recolour them, so `toolbar.svg` is flat black on transparent. The state variants are mock artwork of what the toolbar shows (grey, accent, with the badge Safari draws as a small capsule at the corner); in the real extension, set the badge text with `action.setBadgeText` and keep the template image.
- The `P`, `@`, `!` in the badge variants are live text in the system font; the mocks render them in whatever sans-serif the browser has.
- The Control Center control needs a custom SF Symbol later: import `apps/apple/Resources/Glyphs/control.svg` (or `tools/icons/glyph.svg`) into the SF Symbols app (File ▸ Import Custom Symbol… via a template exported from the `square.and.pencil` symbol), place the shapes in the Regular weight of the template, check Ultralight and Black are interpolated, and export it into the asset catalog as a symbol set.
