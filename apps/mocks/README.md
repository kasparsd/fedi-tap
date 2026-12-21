# FediTap native mocks

Interactive HTML mocks of the native FediTap apps (iPhone, iPad, Mac). They settle the flows and the UX before any Swift is written and act as the spec for it. The decisions behind them are in [`docs/plans/native-apple-apps.md`](../../docs/plans/native-apple-apps.md); screenshots of every step are in [`docs/native/mocks.md`](../../docs/native/mocks.md).

## Run

```sh
cd apps/mocks
npm install
npm run dev          # http://localhost:5190
npm run check        # colour-literal check, then svelte-check (no warnings allowed)
npm run build        # static site in dist/ (relative URLs, host it anywhere)
npm run screenshots  # one PNG per flow step into docs/native/mocks/ and docs/native/mocks.md
```

`npm run screenshots -- --devices iphone,ipad,mac --themes light,dark --flows F2,F4` narrows or widens the capture; PNGs from older step names in the flows, devices and themes a run covers are deleted. `-- --dt xxxl` (or `xxxLarge`, or `ax3`) captures at another Dynamic Type size (iPhone/iPad; the Mac ignores it). `-- --check` loads every step and reports script errors and steps that would advance on their own (no images). The script needs the Chromium that Playwright finds (or `CHROMIUM_PATH`); `tools/optimize-images.py` shrinks the PNGs when Pillow is installed.

In the gallery: pick a flow on the left, press ← / → (or click the step list) to move between steps, and interact with the device: clicking the right control (the step's **Next**) moves on, anything else stays interactive. Device, light/dark and Dynamic Type (Default, xxxLarge, AX3) are in the toolbar, and **All screens** renders every step of every flow for review. The URL holds the state, e.g. `#/flow/F2/step/4?device=iphone&theme=dark&dt=xxxl`; add `bare=1` for the device alone and `instant=1` for no timers or motion.

## Architecture

```
src/
  model/     fixtures.js (the made-up world), world.svelte.js (the one simulated model)
  kit/       native component kit; each header comment names its SwiftUI counterpart
  devices/   frames (IPhone, IPad, Mac desktop with menu bar and Dock; Pane for Split View) + context.js (device, idiom, sizeClass, world)
  screens/   FediTap's own screens, written once; they read size class and idiom from context
  flows/     F1…F17: metadata + ordered steps (state, "next", notes)
  gallery/   the shell: router (URL hash), Stage (a device + a step), notes, screens index
tools/       screenshots.js, check-colors.js, optimize-images.py
```

- **One model.** `World` holds accounts (the iCloud list; each has a `network`, a `serverKind`, an optional `acct` (how a handle-style address is written, `@mira.pds.example`) and a `caps` object that the screens read: the action cards list `caps.actions`, never a protocol name), per-device connected tokens, reactions, drafts, Recent, network condition, ended sessions and all UI state. Mutations are plain methods (`act`, `send`, `beginConnect`, …). It is an instance, not a singleton, so the Screens index can hold one per step. Timers are simulated and skipped with `instant=1`.
- **Action cards.** Under a post or profile, `AccountCards` shows one `AccountCard` per connected account (most recently used first), each resolving the link through its own account (`World.cardState`: loading, ok, failed, ended, unavailable) with its own per-account state (`World.reaction(target, account)`). There is no account switcher; the composer's From row is the only account picker.
- **Composers.** Cancel (leading) and Post (trailing, prominent) sit in the navigation bar on every device, as in Mail and Messages; the multi-account result list has Done trailing. The Mac shows the Esc and ⌘↩ hints on the buttons. A reply shows the same `PostCard`/`ProfileCard` as above the action cards, with "Replying as @…" as the footer under the text, and opens with the card fully visible.
- **Several networks.** The Bluesky account (`BLUESKY` in the fixtures) is not in the default account list: flows about it, and the several-accounts flows, add it with `w.addBluesky()`. A target says which networks it exists on (`on`); a blog post that names an object on each network is a `page` with `objects`, and each card acts on its own network's object and says so (`World.actsOn`). An account whose network is not in `on` is `unavailable`: one compact row in the "Other Accounts" section after the cards, with the reason once in the footer and Post Link once. The Connect field is parsed by `World.parseConnect` (server, `@you@server`, handle, `did:`).
- **Colours.** Only Apple's semantic system colours, defined once in `src/kit/tokens.css` with their exact light and dark values (iOS names on touch, the AppKit ones on the Mac idiom): label levels, system and grouped backgrounds, separator, fills, grays, the blue tint, red for errors and destructive actions only (systemGreen exists for the iOS switch alone). No other colour literals in `kit/` or `screens/`; `tools/check-colors.js` (run by `npm run check`) fails on them, except fixture photos, device frames, the Mac desktop, system keyboard and other apps' screens. Action buttons are plain tint, the on state is the filled symbol and the changed label, avatars are grey monograms, status text is secondary label.
- **Scene.** `screens/Scene.svelte` turns `world.ui` into pixels: the host app behind (Safari, Photos, the FediTap app, system screens), then what is presented over it (system share sheet, the Share extension, sign-in). Flows never draw anything; they set state.
- **Screens adapt, they don't branch.** A screen reads `useDevice()` (`sizeClass: compact|regular`, `idiom: touch|mac`) and never the device name for content. Tokens are scoped by `[data-idiom]` in `kit/tokens.css`, so Mac controls can differ without touching screens. Sizes are in `em`; the frame's font size is the body size times the Dynamic Type scale.
- **Kit components** name their SwiftUI API in the header comment (`NavigationBar`, `List/Section/Row`, `Button`, `Menu`, `Sheet`, `Alert`, `TextEditor`, `Picker`, `Toggle`, `TabBar`, `Sidebar`, `ContentUnavailable`, `SystemShareSheet`, `AuthSession`, …). The Safari extension popup is the one exception: it is HTML, styled like the web app.

## Notices

Every message the app shows belongs to one of four places, each with one look and one kit component. No other notice style exists: no boxes, banners, coloured rows, bold lead-ins or toasts. Symbols and statuses are `secondaryLabel`; `systemRed` is only for a failed action the person must retry ("Couldn't Like", symbol `exclamationmark.circle.fill`, with Try Again; it may also show when Try Again fails a second time). "Signed Out" (`person.crop.circle.badge.exclamationmark`) and "Can't Reach tiny.example" (`wifi.exclamationmark`) stay secondary. The one `--section-gap` (`tokens.css`; 1.3 em on touch, 1.1 em on the Mac) separates cards, sections and the footers' next section everywhere.

| Scope | Component | SwiftUI | Use it for |
|---|---|---|---|
| One account | `kit/CardNotice` | a last row in that account's `Section`: `Label` (footnote, secondary) and one plain `Button` | Signed out (Sign In), can't reach its server (Try Again), an action failed (Try Again), reply sent (View Reply), looking up. At the bottom of the card, below the buttons or in their place, divider above like a list row, symbol in the avatar's column and the status aligned with the name. A Title Case fragment with no full stop ("Can't Reach tiny.example", "Signed Out", "Couldn't Like", "Reply Sent"), at most one trailing action. A state that belongs to one button changes that button instead: a locked account's Follow reads "Requested" (clock, secondary), with no row. Success is quiet: Like, Repost and Bookmark only fill the button; only a reply gets a row. |
| Accounts that can't act on this link | `screens/OtherAccounts` (`Section` + `Row`) | `Section("Other Accounts") { ForEach { Label … } ; Button("Post Link") } footer: { Text(reason) }` | Another network, no matching post. Not one card each: compact rows (small avatar, handle, service), the reason once in the footer, Post Link once as the last row. |
| The whole post or the composer | `kit/SectionFooter` (also `Section`'s `footer`/`error`) | `Section { … } footer: { Text }` | How the link was found ("Found on this page."), "This page names …", "Bluesky posts are always public.", "Images won't be sent to blog.example.", "Replying as @mira@social.example.", a status like "Posted as @mira@social.example." Full sentences with a full stop; Connect's error (red first line) and, while typing an unsupported server, "Unsupported Server" with "This server doesn't offer the sign-in FediTap needs." (secondary). The composer's count stays secondary and, over the limit, reads "12 over the limit" with only the number red and Post disabled. Footnote, `secondaryLabel`, no box, standard footer insets. |
| Nothing to show at all | `kit/ContentUnavailable` | `ContentUnavailableView(title, systemImage:, description:) { action }` | Offline with nothing cached ("No Internet Connection", "FediTap needs a connection to look up this link.", Try Again), nothing found ("Nothing to Act On Here", Open in Browser), no recent activity. A symbol, a title, one sentence and one action; never next to other content. With accounts cached, offline shows the cards with a "Can't Reach" row instead. |

Words: Try Again, not Retry; Sign In for an account that is already added, Connect only for adding a new one (Connect screens, onboarding, "Connect an Account"). No alerts except to confirm something destructive.

The Safari popup is HTML but follows the same four scopes (a notice row inside the account's group, an "Other Accounts" group, footers, a centred symbol-title-sentence-action).

## Copy rules

- **Title Case** for buttons, navigation titles, menu items, alert titles and tab labels ("Open a Link", "Add an Account", "Sign Out on This iPhone").
- **Sentence case** for descriptions, captions, footers and notes.
- No emoji anywhere: icons are SF Symbol names (`kit/Icon.svelte` draws look-alikes; every name must exist in SF Symbols 7).
- No toast and no Undo: actions are toggles (press Liked again to unlike) in the account's own card; failures are a card notice in that card ("Couldn't Like" · Try Again), and the only success with words is "Reply Sent" · View Reply.
- System UI (share sheet, sign-in sheet, Control Center, Settings) is illustrative, not a pixel copy.
- Light screenshots only are committed; dark mode is in the live gallery.

## Add a flow, a step or a screen

- **A step**: add an object to `steps` in `src/flows/Fn.js`: `id`, `title`, `set(w)` (builds the whole state from scratch; the gallery resets the World first and runs the flow's `base(w)`), `next` (what the person does), `notes` (strings prefixed `UX:`, `SwiftUI:`, `Risk:`, `Q:` for an open question, `Credit:`), optional `devices`, `advanceWhen(w)` (true once the person did the thing; it must be false right after `set`, which `npm run screenshots -- --check` verifies) and `advanceTo` (a step id, to skip a transient step such as Sending).
- **A flow**: create `src/flows/Fn.js` and add it to `src/flows/index.js` with `group` (Share sheet, App, Accounts, System) and `devices`.
- **A screen**: add `src/screens/Name.svelte`, use kit components, read `useDevice()` / `useWorld()`, and show it from `Scene.svelte` (or from another screen) based on `world.ui`. New UI state goes in `freshUi()` in `world.svelte.js`.
- **A kit component**: `src/kit/Name.svelte` with the SwiftUI counterpart in its header, styled with the tokens (never fixed colours).

## State of the work

Every flow F1–F17 is complete on iPhone, iPad and Mac, through the same adaptive screens. iPad (regular size class) has the sidebar split view, centred form-sheet Share extension, context menus, keyboard shortcuts (⌘N, ⌘↩) and a Split View scene (Safari + FediTap side by side, drag a link across in F11). The Mac is a 1280×800 macOS 26 desktop: menu bar with FediTap menus, Dock (with Handoff), app window with a source-list sidebar and unified toolbar, window-attached sheets, a Settings window (⌘, with Accounts/General/Safari/About panes), Safari with the Share menu and extension popover, Services, `web+` links and hover states. Slide Over, several FediTap windows and Stage Manager are not mocked. The app icon and Safari toolbar glyphs come from `public/icons/` (generated by the icon tooling).
