# FediTap icons

The FediTap mark is three five-armed asterisks joined into one shape, white on `#00a6f5`.
Its geometry lives in one place, `mark.js`, and everything else is generated from it.

## The mark

On a 512 grid, three centres at the corners of an equilateral triangle of side 140 around the centroid G = (256, 262).
Each centre has five arms, 72° apart, with round caps and a stroke of 34.
One arm runs from the centre to G and stops there (the hub spoke).
The other four are (side / 2) / cos 42° ≈ 94.2 long, which is exactly where the arm either side of the spoke meets the matching arm of the neighbouring star.
So the three stars join in a loop with the hub inside, and the remaining arms point outward.
`MARK_SMALL` has a stroke of 36 for 16 to 32 px glyphs; thicker than that and the loops fill in at 16 px.

## What is generated where

`npm run icons` (Node, no dependencies; `--out DIR` writes the tree elsewhere) writes:

| File | What |
|---|---|
| `tools/icons/icon.svg` | The web icon source: white round-capped strokes on blue. |
| `tools/icons/glyph.svg` | The mark alone, black on transparent, as one merged path of filled capsules (no strokes), for template use. |
| `tools/screenshots/og-image.svg` | Only the mark group is replaced. |
| `apps/apple/Resources/AppIcon.icon/` | The Icon Composer document (`icon.json` and `Assets/mark.svg`) used by iOS, iPadOS and macOS. |
| `apps/apple/Resources/Glyphs/` | `toolbar.svg` (Safari toolbar template), the mock states `toolbar-accent`, `-badge-post`, `-badge-profile`, `-done`, `-error`, and `control.svg` (the Control Center "Write a post" control: the mark with a small pencil). |
| `apps/mocks/public/icons/` | Copies of `glyph.svg` and the Glyphs for the mocks. |

Other scripts (Playwright's Chromium; set `CHROMIUM_PATH` to use another):

- `npm run icons:web` renders `icon.svg` to `public/icon-192.png`, `public/icon-512.png` and `public/apple-touch-icon.png`.
  `node tools/screenshots/og-image.js` renders `public/og-image.png`.
- `npm run icons:previews` writes `apps/mocks/public/icons/app-icon-{default,dark,clear-light,clear-dark,tinted-light,tinted-dark}-{1024,180}.png`.

**The app-icon PNGs are approximations.**
They draw the same layer with a squircle mask, a soft shadow, inner edge light and a sheen, so the mocks show each appearance, but they are not Apple's Liquid Glass.
On a Mac with Xcode 26, `python3 tools/icons/render-apple-icons.py` renders the real renditions with `ictool` from `AppIcon.icon` over the same filenames.
It cannot run on Linux.

`npm run icons` is idempotent: running it twice leaves no diff.

## The app icon

- Canvas 1024. The mark is drawn at twice its size on the web icon (about 723 × 635 px, 70% of the canvas width, inside the safe area) and centred on its bounds.
- One group with one flat white filled layer, glass on, specular on, a little translucency and a neutral shadow. The mark is connected, so Liquid Glass lights it as one piece; the system adds the glass, shadow and mask.
- Background: a vertical gradient from `#2db8ff` to `#0092e0` (light) and `#0f2433` to `#04090e` (dark, blue-tinted near black). In dark mode the mark softens to pale blue. In tinted and clear looks it is grey.
- `supported-platforms: squares: shared` makes one document serve iOS, iPadOS and macOS 26.

## Platform notes

- iOS, iPadOS and macOS 26 use the one `.icon`. Add it to the app target in Xcode 26 as the App Icon; no asset catalog is needed.
- macOS 26 masks the icon to the same rounded square as iOS, so there is no separate Mac artwork.
- Safari toolbar icons are templates: the system recolours them, so `toolbar.svg` is flat black on transparent.
  The real extension ships only that plain template and draws its badge with Safari's own `browser.action.setBadgeText` (and `setBadgeBackgroundColor`).
  The `toolbar-*` state variants, with a badge baked in, are mock artwork of what the toolbar shows; the `P`, `@` and `!` in them are live text in the system font.
- The Control Center control will need a custom SF Symbol: import `apps/apple/Resources/Glyphs/control.svg` (or `tools/icons/glyph.svg`) into the SF Symbols app using a template exported from the `square.and.pencil` symbol, place the shapes in the Regular weight, check that the Ultralight and Black weights interpolate, and export the symbol into the asset catalog.
