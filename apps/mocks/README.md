# FediTap native mocks

Interactive HTML mocks of the native FediTap apps (iPhone, iPad, Mac). They settle the flows and the UX before any Swift is written and act as the spec for it. The decisions behind them are in [`docs/plans/native-apple-apps.md`](../../docs/plans/native-apple-apps.md); screenshots of every step are in [`docs/native/mocks.md`](../../docs/native/mocks.md).

## Run

```sh
cd apps/mocks
npm install
npm run dev          # http://localhost:5190
npm run check        # svelte-check, no warnings allowed
npm run build        # static site in dist/ (relative URLs, host it anywhere)
npm run screenshots  # one PNG per flow step into docs/native/mocks/ and docs/native/mocks.md
```

`npm run screenshots -- --devices iphone,ipad,mac --themes light,dark --flows F2,F4` narrows or widens the capture. `-- --check` loads every step and reports script errors and steps that would advance on their own (no images). The script needs the Chromium that Playwright finds (or `CHROMIUM_PATH`); `tools/optimize-images.py` shrinks the PNGs when Pillow is installed.

In the gallery: pick a flow on the left, press ← / → (or click the step list) to move between steps, and interact with the device: clicking the right control (the step's **Next**) moves on, anything else stays interactive. Device, light/dark and Dynamic Type (Default, xxxLarge, AX3) are in the toolbar, and **All screens** renders every step of every flow for review. The URL holds the state, e.g. `#/flow/F2/step/4?device=iphone&theme=dark&dt=xxxl`; add `bare=1` for the device alone and `instant=1` for no timers or motion.

## Architecture

```
src/
  model/     fixtures.js (the made-up world), world.svelte.js (the one simulated model)
  kit/       native component kit; each header comment names its SwiftUI counterpart
  devices/   frames only (IPhone, IPad, Mac) + context.js (device, idiom, sizeClass, world)
  screens/   FediTap's own screens, written once; they read size class and idiom from context
  flows/     F1…F16: metadata + ordered steps (state, "next", notes)
  gallery/   the shell: router (URL hash), Stage (a device + a step), notes, screens index
tools/       screenshots.js, optimize-images.py
```

- **One model.** `World` holds accounts (the iCloud list), per-device connected tokens, reactions, drafts, Recent, network condition, ended sessions and all UI state. Mutations are plain methods (`act`, `undo`, `send`, `beginConnect`, …). It is an instance, not a singleton, so the Screens index can hold one per step. Timers are simulated and skipped with `instant=1`.
- **Scene.** `screens/Scene.svelte` turns `world.ui` into pixels: the host app behind (Safari, Photos, the FediTap app, system screens), then what is presented over it (system share sheet, the Share extension, sign-in). Flows never draw anything; they set state.
- **Screens adapt, they don't branch.** A screen reads `useDevice()` (`sizeClass: compact|regular`, `idiom: touch|mac`) and never the device name for content. Tokens are scoped by `[data-idiom]` in `kit/tokens.css`, so Mac controls can differ without touching screens. Sizes are in `em`; the frame's font size is the body size times the Dynamic Type scale.
- **Kit components** name their SwiftUI API in the header comment (`NavigationBar`, `List/Section/Row`, `Button`, `Menu`, `ContextMenu`, `Sheet`, `Alert`, `Toast`, `TextEditor`, `Picker`, `Toggle`, `TabBar`, `Sidebar`, `ContentUnavailable`, `SystemShareSheet`, `AuthSession`, …). The Safari extension popup is the one exception: it is HTML, styled like the web app.

## Add a flow, a step or a screen

- **A step**: add an object to `steps` in `src/flows/Fn.js`: `id`, `title`, `set(w)` (builds the whole state from scratch; the gallery resets the World first and runs the flow's `base(w)`), `next` (what the person does), `notes` (strings prefixed `UX:`, `SwiftUI:`, `Risk:`, `Q:` for an open question, `Credit:`), optional `devices`, `advanceWhen(w)` (true once the person did the thing; it must be false right after `set`, which `npm run screenshots -- --check` verifies) and `advanceTo` (a step id, to skip a transient step such as Sending).
- **A flow**: create `src/flows/Fn.js` and add it to `src/flows/index.js` with `group` (Share sheet, App, Accounts, System) and `devices`.
- **A screen**: add `src/screens/Name.svelte`, use kit components, read `useDevice()` / `useWorld()`, and show it from `Scene.svelte` (or from another screen) based on `world.ui`. New UI state goes in `freshUi()` in `world.svelte.js`.
- **A kit component**: `src/kit/Name.svelte` with the SwiftUI counterpart in its header, styled with the tokens (never fixed colours).

## State of the work

iPhone: every flow F1–F16 is complete, with real interactions. iPad and Mac render the same steps through the same adaptive screens in basic frames (sidebar on regular width, centred form sheet on iPad, window-attached sheet on Mac); Split View, Slide Over, the Dock, several windows, pointer hover and the Settings window are for the polish pass. The app icon and Safari toolbar glyphs come from `public/icons/` (generated by the icon tooling).
