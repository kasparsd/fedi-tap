# Native FediTap mocks: Apple HIG and platform-convention review

Research input for the mock polish pass and the SwiftUI build. Not canonical: accepted decisions move into `docs/plans/native-apple-apps.md` and `apps/mocks/README.md`. Reviewed 2026-12-21 against the mocks on branch `claude/optimistic-goodall-bfofhw` (`apps/mocks/src/**`, the iPhone screenshots in `docs/native/mocks/`, and live captures of a few iPad and Mac steps).

## Verdict

The mocks are structurally close to native: inset grouped lists, a floating Liquid Glass tab bar, `Picker(.menu)` rows, a switch in a list row, a confirmation dialog for removal, `ContentUnavailableView` states, and the sign-in step showing the system "wants to use … to sign in" alert before `ASWebAuthenticationSession`. The owner's impression of "nonstandard conventions" is nevertheless right, and it comes from about a dozen specific choices rather than from the overall look:

1. Custom feedback chrome (a toast with Undo) where Apple uses the state change itself, a haptic and inline status.
2. Button placement and roles that break sheet and toolbar rules (Done on the leading edge, no Cancel pair, a text "back" button, a full-width glass CTA in the content layer).
3. A tab bar that holds an action (Post), an avatar strip instead of a menu for choosing an account, per-row "···" menus instead of swipe actions and detail pages, and a chip/accordion From row.
4. A composer that never shows its keyboard, so the keyboard accessory bar, where Apple-style composers keep visibility, language, photos and the counter, does not exist yet.
5. Mac and iPad that still use iPhone idioms (in-window Settings, an app-name sidebar header, a nav bar and a Done button inside a popover).
6. No Reduce Transparency, Increase Contrast or Reduce Motion handling, and many small buttons under the 44 pt hit region.
7. Sentence-case buttons and titles next to Title Case system chrome.

None of this contradicts a settled product decision. Two decisions do push toward non-native UI (compose as a top-level tab, and the signed-out extension that cannot open the app); both are covered with a native route to the same outcome.

## How this was checked

- HIG text was read from the same JSON that powers developer.apple.com/design/human-interface-guidelines (`/tutorials/data/design/human-interface-guidelines/<page>.json`) for: sheets, toolbars, alerts, action sheets, tab bars, sidebars, onboarding, managing accounts, settings, buttons, toggles, pickers, text fields, lists and tables, context menus, pull-down buttons, popovers, modality, feedback, undo and redo, activity views, materials, layout, typography, accessibility, the menu bar, windows, writing and keyboards. Quotes below are short excerpts of that text.
- iOS 26 and Liquid Glass specifics that the HIG pages do not spell out (the xmark `Button(role: .close)`, `.toolbarTitleMenu`, `.navigationSubtitle`, `Tab(role: .search)`, `.tabViewBottomAccessory`, `.glassEffect`, `.menuActionDismissBehavior`, chevron-only back buttons, iOS 26 grouped-header casing) come from WWDC25 sessions [219 Meet Liquid Glass](https://developer.apple.com/videos/play/wwdc2025/219/) and [356 Get to know the new design system](https://developer.apple.com/videos/play/wwdc2025/356/) and the [Apple newsroom announcement](https://www.apple.com/newsroom/2025/06/apple-introduces-a-delightful-and-elegant-new-software-design/). I did not fetch those pages in this review, so each such point is marked *(verify)* and should be checked in Xcode 26 or on a device before it is copied into the spec.
- Screens: every iPhone step in `docs/native/mocks/` was spot-checked (F1, F2, F3, F4, F5, F6, F8, F12, F14, F15, F16), plus live captures of iPad and Mac steps. The other agent is mid-edit on `apps/mocks`, and iPad and Mac are still in the basic frames the README describes; the Mac and iPad findings are therefore about structure, not pixels. Heads-up for that agent: in my build the iPad sidebar and the Mac in-window sidebar rendered empty (`AppHome.svelte` passes `items` while `Sidebar.svelte` now expects `sections`).
- Not covered: Split View and Slide Over, the Mac Safari extension popover pixel by pixel, F9, F10, F11, F13 on iPad and Mac, real VoiceOver output, and real SF Symbols (the kit draws stand-ins).

Screenshot references (committed): `docs/native/mocks/F2/06-liked-iphone.png`, `F2/02-share-sheet-iphone.png`, `F8/03-long-press-iphone.png`, `F8/05-accounts-tab-iphone.png`, `F8/07-confirm-remove-iphone.png`, `F15/03-rules-iphone.png`, `F4/05-failed-iphone.png`, `F3/01-extension-iphone.png`, `F1/01-welcome-iphone.png`, `F1/06-enable-iphone.png`, `F14/01-root-iphone.png`, `F16/03-found-on-page-iphone.png`, `F12/03-refused-iphone.png`, `F12/04-toast-fail-iphone.png`. Scratchpad captures (not committed; regenerate with the URL pattern in the README): `…/scratchpad/hig-shots/F2-4-mac-light.png`, `F2-4-ipad-light.png`, `F4-3-mac-light.png`, `F14-1-mac-light.png`, `F8-5-ipad-light.png`, `F1-2-ipad-light.png`, `F6-4-iphone-dark.png`.

Severity: **High** looks non-native or breaks a convention people rely on. **Medium** noticeable to a seasoned Apple designer or costs usability. **Low** polish.

---

## 1. Share extension presentation and sheets

### 1.1 Done sits on the leading edge, alone, with no Cancel — High

- Where: `screens/ShareExtension.svelte` (the `leading` snippet), `screens/Composer.svelte` results step, flows F2 (steps 4–9), F3, F7, F12, F16 popup on iPhone. See `F2/06-liked-iphone.png`: a white "Done" capsule at top left.
- Non-standard: HIG Sheets: "In iOS and iPadOS, for sheets with a single view, the Cancel button belongs on the leading edge of the top toolbar. When present, the Done button belongs on the trailing edge." and "If you provide a Done button, always pair it with a Cancel button … or a Back button." Toolbars: "Use the standard Back and Close buttons … Prefer the standard symbols … don't use a text label that says Back or Close", and "Use the .prominent style for key actions such as Done … put it on the trailing side." The composer's results step also replaces the toolbar action with a full-width "Done" button at the bottom.
- Standard: [sheets](https://developer.apple.com/design/human-interface-guidelines/sheets), [toolbars](https://developer.apple.com/design/human-interface-guidelines/toolbars). In the card state nothing is committed, so the leading item is the standard Close (an `xmark` glass circle, no text). When there is a result to acknowledge, Done goes trailing and prominent.
- Change: card state: leading `Button(role: .close)` rendered as the glass `xmark` circle *(verify)* in `ToolbarItem(placement: .cancellationAction)`; no Done. Composer: keep Cancel leading and Post trailing (they are correct), but on the results step put "Done" in `.confirmationAction` and drop the large bottom button. Mac popover: see 1.4.

### 1.2 The sheet is titled with the app name — Medium

- Where: `ShareExtension.svelte` (`title="FediTap"`, `subtitle` = server), every Share-card screenshot.
- Non-standard: Toolbars: "Don't title windows with your app name. Your app's name doesn't provide useful information about your content hierarchy"; "keep the title under 15 characters". The system already shows the extension's name in the share sheet.
- Standard: [toolbars](https://developer.apple.com/design/human-interface-guidelines/toolbars). Title what the sheet is about.
- Change: title by object ("Post", "Profile", "Link", "Photos"), or leave the title empty and let the post card lead (Notes does this). Use `.navigationSubtitle` for the server if kept *(verify)*. Compose states keep "Reply", "Write a Post", "New Post" (Title Case, see 8.1).

### 1.3 Grabber and detents on a fixed sheet — Low

- Where: `kit/Sheet.svelte` (`grabber = true` by default), the Share card and composer. `F2/06-liked-iphone.png` shows a grabber and then ~45% empty sheet below the actions.
- Non-standard: Sheets: "Include a grabber in a resizable sheet" and "the compose sheets in Messages and Mail display only at full height". A grabber promises resizing that is not offered; the Share card leaves a large empty area.
- Standard: [sheets](https://developer.apple.com/design/human-interface-guidelines/sheets). `.presentationDragIndicator(.hidden)` for single-detent compose; `.presentationDetents([.medium, .large])` for the short card.
- Change: hide the grabber on composer states. Q for device testing: whether an iOS Share extension can request a medium detent at all (the system presents extension sheets; the mock assumes `large`). If it cannot, drop the empty area by anchoring content at the top (as now) and accept it, but do not draw a grabber that implies resizing.

### 1.4 Mac: a nav bar, a Done button and a wrapped button row inside the Share popover — Medium

- Where: `ShareExtension.svelte` on Mac; `scratchpad/hig-shots/F2-4-mac-light.png` and `F4-3-mac-light.png`.
- Non-standard: Popovers: "Use a Close button for confirmation and guidance only … Otherwise, a popover generally closes when people click or tap outside its bounds." and "Always save work when automatically closing a nonmodal popover." The card state in the popover has a Done capsule; the four actions wrap 3 + 1 (Reply orphaned).
- Standard: [popovers](https://developer.apple.com/design/human-interface-guidelines/popovers); macOS share extensions are popovers anchored to the Share button ([activity views](https://developer.apple.com/design/human-interface-guidelines/activity-views): "prefer the system-provided composition view because it provides a consistent sharing experience").
- Change: card state on Mac has no title bar and no Done; Esc or click-away closes. Lay the four actions in one row (or a 2 × 2 grid) with equal widths via `ControlGroup`/`Grid`. The composer state keeps Cancel and Post (that is a legitimate explicit commit), and click-away must keep the draft.
- Also: for compose states only, consider `SLComposeServiceViewController` (it gives the system Cancel/Post chrome and is what HIG means by "system-provided composition view"). The card with actions is not a composition, so a custom `UIHostingController` is the right tool there. Owner decision O6.

### 1.5 Closing while sending uses an informational alert — Medium

- Where: `ShareExtension.svelte` (`closeEarly` alert: title "FediTap will finish this when you open it", buttons "Keep waiting" / "Close"), `F6/06-close-early`.
- Non-standard: Alerts: "Avoid using an alert merely to provide information"; the title is a statement not a question; "Close" does not name the result; the message explains the buttons ("Avoid explaining alert buttons"). Sheets: "Support swiping to dismiss … If people have unsaved changes … use an action sheet to let them confirm." Action sheets: Mail's Cancel gives "delete the draft, or save the draft".
- Standard: [action sheets](https://developer.apple.com/design/human-interface-guidelines/action-sheets), [alerts](https://developer.apple.com/design/human-interface-guidelines/alerts).
- Change: `.confirmationDialog("Still Sending", isPresented:)` with "Finish in FediTap Later" and "Keep Waiting" (cancel role), triggered both by the toolbar Close and by swipe-down (`.interactiveDismissDisabled(isSending)` plus a custom path). The same dialog pattern applies to Cancel on a composer with typed text ("Delete Draft" destructive, "Save Draft", "Cancel"); the mock's Cancel in the app composer discards silently.

### 1.6 Tapping the author or a reply asks "Open in FediTap?" — Medium

- Where: `ShareExtension.svelte` (`oia` alert), `PostCard.svelte` (author button).
- Non-standard: an alert used as a navigation confirmation. HIG Alerts: use for "critical" information and consequential choices, "sparingly". Nothing is destroyed by opening an app.
- Standard: a button that states where it goes, with the system's trailing arrow symbol (as links to other apps do): [buttons](https://developer.apple.com/design/human-interface-guidelines/buttons).
- Change: make the author row a plain `Button` or `Link` with a trailing `arrow.up.forward.app` and the label "Open in FediTap"; no alert. Where iOS cannot open the app from the extension (plan: to verify), show the fallback as inline footnote text under that row, not a modal.

---

## 2. Action buttons, toggled states, feedback

### 2.1 "Prominent" means both "on" and "do this next" — High

- Where: `screens/ActionRow.svelte` (`borderedProminent` when `readyAction`; `pressed` styling), `kit/Button.svelte`; `F2/06-liked-iphone.png` (Liked is a solid blue pill, the rest pale blue), F3 step 6.
- Non-standard: Buttons: "use a button that has a prominent visual style for the most likely action in a view … Keep the number of prominent buttons to one or two." After you Like, the loudest control on screen is the one you already pressed, and it reads as the next call to action. The same style is used in the "ready" state to mean "press this". Toggles: "Avoid relying solely on different colors to communicate state"; a button that behaves like a toggle "update[s] its appearance — typically by changing the background".
- Standard: [toggles](https://developer.apple.com/design/human-interface-guidelines/toggles), [buttons](https://developer.apple.com/design/human-interface-guidelines/buttons), SF Symbols filled variants.
- Change: each action is `Toggle(isOn:) { Label("Like", systemImage: "heart") }.toggleStyle(.button)` (or `Button` with `.symbolVariant(isOn ? .fill : .none)`), tinted per action only when on (heart: system pink/red; repost: green; bookmark: orange are the Fediverse-client convention, or just `.tint`), label changes to "Liked". `.contentTransition(.symbolEffect(.replace))` and `.symbolEffect(.bounce, value:)` for the change. Never use `.borderedProminent` for toggled state. For the "ready" state (F3), ring or order the button first and say so in a footnote; do not recolour it prominent.

### 2.2 The toast with "Undo" is not a native pattern, and it duplicates the toggle — High

- Where: `kit/Toast.svelte`, `ShareExtension.svelte`, `AppHome.svelte`, `SafariPopup.svelte`; `F2/06`, `F2/07`, `F12/04-toast-fail-iphone.png`.
- Non-standard: SwiftUI and UIKit have no toast; the kit says so itself. HIG Feedback: "Consider integrating status feedback into your interface … near the items it describes"; "When it makes sense, confirm that a significant action or task has completed … people typically expect their action or task to succeed, they only need to know when it doesn't." Alerts: "Avoid displaying alerts for common, undoable actions". And the buttons already toggle, so tapping Liked undoes the like; the toast's Undo is a second path to the same thing.
- Standard: [feedback](https://developer.apple.com/design/human-interface-guidelines/feedback), [undo and redo](https://developer.apple.com/design/human-interface-guidelines/undo-and-redo) (shake to undo, standard system symbols if a button is needed, "highlight the results"), [playing haptics](https://developer.apple.com/design/human-interface-guidelines/playing-haptics). The nearest Apple precedent for a bottom Undo is Mail's "Undo Send" in the bottom bar, used for a destructive-ish send, not for a like.
- Change:
  - Success: the button itself flips (symbol fill, label "Liked") with `.sensoryFeedback(.success, trigger:)`, and a one-line caption row under the actions: "Liked as @mira@social.example" (`Text` in `.footnote`, secondary), which is also the "as which account" principle from the plan. Post an `AccessibilityNotification.Announcement("Liked as …")` for VoiceOver.
  - Undo: tap the toggled button; on Mac also ⌘Z via `UndoManager`; on iPhone shake works for free when the extension view registers undo.
  - Failure: inline row with the reason and a Retry button (like Mail's connection status), and `.sensoryFeedback(.error, …)`. Reserve an `.alert` for failures that need a decision.
  - Post sent: the Results list already shows state per account; that is the confirmation. Delete the Toast component, or keep it only as an explicit mock of Mail-style "Undo Send" if the owner wants a post-send undo window (O2).

### 2.3 Several symbols are not SF Symbols — Medium

- Where: `kit/Icon.svelte` (header: "`name` is the SF Symbol it draws"), `ActionRow.svelte`.
- Non-standard: `reply` and `sidebar` are not SF Symbol names; `repeat` is a real symbol but means repeat playback, not boost. `person.checkmark` should be checked in the SF Symbols app (`person.fill.checkmark` and `person.crop.circle.badge.checkmark` are the known names). Hand-drawn stroke icons at one weight also do not follow symbol weight matching the text (a stand-in limitation, fine for mocks, but the names are the spec).
- Standard: [SF Symbols](https://developer.apple.com/design/human-interface-guidelines/sf-symbols): "Consider using SF Symbols to provide familiar, scalable tab bar icons"; match common-action symbols ([buttons](https://developer.apple.com/design/human-interface-guidelines/buttons): "Try to associate familiar actions with familiar icons").
- Change: rename to `arrowshape.turn.up.left` (reply), `arrow.2.squarepath` (repost; the usual Fediverse-client choice), `sidebar.left`, `heart`/`heart.fill`, `bookmark`/`bookmark.fill`, `person.badge.plus` (Follow), and a verified following symbol. Add a lint note in `Icon.svelte`'s header that every name must exist in SF Symbols 7. Replace the `🏞` emoji in `kit/SystemShareSheet.svelte` with an image placeholder.

### 2.4 Four equal pills fill the sheet; wrapping is accidental — Medium

- Where: `ActionRow.svelte` (`auto-fit minmax(8.2em, 1fr)`), Mac capture (3 + 1 orphan), iPad capture (four stretched pills across a 640 pt sheet).
- Standard: HIG Buttons: use style, not size, to rank choices; "two buttons of different sizes near each other can make the interface look confusing" (the inverse holds: equal siblings should form one set). Layout: adapt to Dynamic Type by stacking.
- Change: a `Grid` 2 × 2 on compact and one row on regular/Mac with a fixed max width; at accessibility Dynamic Type sizes collapse to one column via `ViewThatFits` or `@Environment(\.dynamicTypeSize).isAccessibilitySize`. Alternatively, icon-over-label vertical buttons (Photos' share-sheet actions look like this). Owner decision O4 on labelled vs icon-only.

### 2.5 Long-press "Like as …" is hand-built and lists unavailable items — Medium

- Where: `ActionRow.svelte` (custom `ContextMenu`, header "Act as", disabled "Bookmark isn't available on blog.example"), `kit/ContextMenu.svelte`; `F8/03-long-press-iphone.png` (menu overlays the other buttons, no icons).
- Non-standard: Context menus: "Hide unavailable menu items, don't dim them"; "A context menu seldom displays a title"; "Always make context menu items available in the main interface, too"; items "hidden by default, so people might not know it's there".
- Standard: [context menus](https://developer.apple.com/design/human-interface-guidelines/context-menus), [pull-down buttons](https://developer.apple.com/design/human-interface-guidelines/pull-down-buttons) ("You can also let people reveal a pull-down menu by performing a specific gesture on a button").
- Change: `Menu { ForEach(accounts) { Toggle("Like as \(a.handle)", isOn: …) } } label: { … } primaryAction: { like() }` (tap acts as the current account; long-press opens the menu). Use `Toggle` items so each shows its checkmark ("Liked as …" is the checked state, not a different string), drop the "Act as" header, hide accounts that can't bookmark. Make it discoverable in the main UI via the account menu in 3.1, and teach the long-press once with TipKit (`.popoverTip`) instead of the repeated footer sentence "Press and hold an action to use another." that appears on the card and in Accounts.

### 2.6 Smaller items — Low

- `ActionRow.svelte` "Ready: Like as … Nothing is sent until you tap it." is bold tinted body text. Use a `.footnote` secondary caption; the highlight is the order (focus the button), not colour.
- Follow lives inside the post card footer as a small bordered pill while Like and friends are large pills below: two styles for sibling actions. Put Follow with the author row as a `.bordered` `.controlSize(.small)` button only for profiles, or move it into the same action group.
- Post-card footer "pixel.example · Public / Found on this page" is fine content; make "Found on this page" a `.footnote` `Label` with `checkmark.seal`-style symbol or leave plain; no change needed to the wording.

---

## 3. Accounts

### 3.1 The avatar strip with "Acting as" text — Medium

- Where: `screens/AccountSwitcher.svelte`; `F8/01-acting-as-iphone.png`, `F2/08-several`.
- Non-standard: three tiny initials avatars and a custom ring plus a two-line caption take a full row at the top of the card; the avatars are not labelled except for VoiceOver, so they identify nobody at a glance. The control that chooses among N peers is a `Picker`/`Menu` everywhere in the system (Safari profile, Mail's account chooser, Messages SIM, Photos library). "Acting as" is jargon.
- Standard: [pull-down buttons](https://developer.apple.com/design/human-interface-guidelines/pull-down-buttons) ("clarify the button's target or customize its behavior"); [pickers](https://developer.apple.com/design/human-interface-guidelines/pickers); [toolbars](https://developer.apple.com/design/human-interface-guidelines/toolbars). Fediverse clients (Ivory, Ice Cubes, Mona) use the avatar as a button.
- Change: a single `Menu` in the nav bar: `ToolbarItem(placement: .topBarTrailing) { Menu { Picker("Account", selection: $current) { ForEach(accounts) { Label($0.handle, …).tag($0.id) } } } label: { AvatarView(current) } }` (or `.toolbarTitleMenu` with the handle as the title) *(verify)*, shown only with more than one account. The confirmation line in 2.2 ("Liked as @mira@social.example") replaces the "Acting as" caption. In the app's Open tab the same menu sits in its toolbar.

### 3.2 Per-row "···" menus, a selection check and no detail page — Medium

- Where: `screens/Accounts.svelte`; `F8/05-accounts-tab-iphone.png` (ellipsis dots are tiny and pale, a check sits next to them, the handle line wraps to two lines).
- Non-standard: Lists: "Use an info button only to reveal more information"; rows that act on a thing are tapped, swiped or long-pressed, not given trailing ellipsis menus. Hit target is under 44 pt. Account management lives in a detail screen in every Apple app (Mail > Accounts > an account).
- Standard: [lists and tables](https://developer.apple.com/design/human-interface-guidelines/lists-and-tables), [managing accounts](https://developer.apple.com/design/human-interface-guidelines/managing-accounts) ("Provide a clear way to initiate account deletion").
- Change: `NavigationLink` row → Account detail `Form` with: current-account toggle or "Use as Default", "Sign Out on This iPhone", and a destructive "Remove Account…" at the bottom. Also `.swipeActions(edge: .trailing) { Button("Remove", role: .destructive) }` and `.contextMenu` with the same items. The removal `confirmationDialog` the mock already uses is correct (destructive button on top, Cancel at the bottom, `F8/07-confirm-remove-iphone.png`), and on iPad it must anchor as a popover to the row. Keep the subtitle to the handle; put "Mastodon · no Bookmark" in the detail page.

### 3.3 Two "Add account" controls; Connect buttons inside rows — Low

- `Accounts.svelte` has a toolbar `plus` and a list row "Add account". Keep one (toolbar `plus`, glass, matches iOS 26 apps; Mail uses a row "Add Account"). The "Connect on this iPad" bordered buttons inside cell rows are heavy; use a tinted text "Connect" button or make the row itself the button.

### 3.4 Sign-in state: "Signed out in the extension" — Medium (decision-driven)

- Where: `ShareExtension.svelte` signed-out branch (F3, F10); plan decision "Share extensions can't present `ASWebAuthenticationSession` reliably".
- The `ContentUnavailableView` with one prominent button is the right native shape, and the copy is good. Two native improvements: (a) the button should say what it does ("Open FediTap" with `arrow.up.forward.app`) and, where iOS cannot open the app, degrade to inline text "Open FediTap from your Home Screen" rather than a failed button; (b) HIG Managing accounts: "Delay sign-in for as long as possible … give people a chance to get a sense of what your app does". Showing the public post (fetched from its own server, no account) before asking to connect keeps the plan's "show the thing first" principle. Owner decisions O7 and O8; test on device whether `ASWebAuthenticationSession` actually works from the extension before accepting the plan's premise.

---

## 4. Composer

### 4.1 The keyboard and its accessory bar are missing — High

- Where: `screens/Composer.svelte`, flows F4, F5, F6, F11, F15; every compose screenshot (`F4/03-typed-iphone.png`, `F15/03-rules-iphone.png`) shows no keyboard.
- Non-standard: iPhone compose sheets are always shown with the keyboard up, which leaves about 40% of the sheet. The mock lays out text, images, From, visibility, language, counter and errors as one long scroll the keyboard will mostly cover. Apple-style and Fediverse composers (Mail, Messages, Ivory, Ice Cubes) put the editor first and the options in a bar above the keyboard.
- Standard: [text fields](https://developer.apple.com/design/human-interface-guidelines/text-fields) (keyboard type, return key), [toolbars](https://developer.apple.com/design/human-interface-guidelines/toolbars), [keyboards](https://developer.apple.com/design/human-interface-guidelines/keyboards) (Full Keyboard Access, shortcuts).
- Change: render a system keyboard frame in the composer steps, and move the secondary controls into the accessory bar: `ToolbarItemGroup(placement: .keyboard) { PhotosPicker(…); Menu { Picker("Visibility" …) } label: { Image(systemName: "globe.americas") }; Menu { Picker("Language" …) }; Spacer(); CounterView }` with a Menu for visibility (icons `globe`, `lock.open`, `lock`, `at` in the Mastodon order) and a Menu for language that shows recents first and "More Languages…" pushing a searchable list. Keep the full Form rows only for the Mac/iPad wide layouts where there is no on-screen keyboard.

### 4.2 From row: chips in an accordion — Medium

- Where: `screens/FromRow.svelte`; `F15/03-rules-iphone.png` (three pills wrap onto three lines, a faint chevron.down, an inline text-link "Remove blog.example").
- Non-standard: Mail's From is one line, label left, value right, one tap to choose. Avatar pills are custom chrome; an accordion of rows with checkmarks is a disclosure but not an Apple multi-select pattern; the inline blue "Remove …" is a text link inside a status note.
- Standard: [lists and tables](https://developer.apple.com/design/human-interface-guidelines/lists-and-tables) (selection shows a checkmark); [pickers](https://developer.apple.com/design/human-interface-guidelines/pickers).
- Change: a row `LabeledContent("From") { Text(summary) }` where summary is "@mira@social.example" or "3 accounts"; tap pushes "Post From" (`List(selection:)` with checkmarks in edit mode, or `Toggle` rows). For one-tap use, `Menu` with `Toggle` items and `.menuActionDismissBehavior(.disabled)` *(verify)*. Capability gaps go in that list's section footer ("Images won't go to blog.example"), with the account row itself offering a swipe or toggle off. The row appears only in a new post with 2+ accounts (the plan already says this).

### 4.3 Image attachments and alt text — Medium

- Where: `Composer.svelte` Images section; `F6/04-described-iphone.png`, dark capture `F6-4-iphone-dark.png` (alt text is cut off mid-word: "The lighthouse at sur").
- Non-standard: alt text is a one-line field squeezed beside a thumbnail; alt text can be long (Mastodon allows 1,500 characters). Thumbnails are in list rows with a trash icon; "Add photo" is a blue row. The section footer is advocacy copy ("Add a description so everyone can follow the picture …").
- Standard: attachments in Mail and Messages are a thumbnail strip with an overlay remove button; Ivory, Ice Cubes and Mona show an "ALT" badge on the thumbnail that opens a sheet with the picture and a multi-line editor. Text fields: "use a text view to input larger amounts of text".
- Change: a horizontally scrolling strip of rounded thumbnails under the editor, each with an `xmark.circle.fill` overlay (44 pt hit region) and an "ALT" capsule (filled when a description exists); tapping opens a medium-detent sheet: image preview, `TextEditor` with counter, Cancel / Done. Add through `PhotosPicker(selection:maxSelectionCount: 4, matching: .images)` from the accessory bar, with drag to reorder. The plan's "asked for, not required" decision is kept: show a small "ALT" badge in warning colour for missing ones and say why once, in the strip's accessibility hint or one footnote.

### 4.4 Counter — Low

- `kit/TextEditor.svelte` draws "40 of 500, social.example" bottom-right inside the editor. Mastodon-style clients show the remaining count (counting down) in the toolbar or keyboard bar and turn it red past zero; Messages shows a counter only near a limit. Move it to the accessory bar (4.1), show "460" (or a small `Gauge`), keep the strictest-server name as a second line only with several accounts, and announce threshold crossings to VoiceOver.

### 4.5 Reply context is explained with sentences — Low

- `Composer.svelte` reply: a row "Replying as @mira@social.example / Replies come from one account, the one that can see the post." and a second row with the reply glyph and the original text. HIG alerts and onboarding: do not explain what is evident. Use a compact header "Reply to Noor Haddad" with a collapsed quote of the original (three lines, expandable). The account is in the toolbar menu (3.1). Keep the one-account rule in the plan, not on screen.

### 4.6 A dead "Schedule · Later" row — Low

- `Composer.svelte` shows a disabled "Schedule" row and a footer "Scheduling for servers that support it is planned for a later version." A disabled placeholder for an unshipped feature is not a native pattern: Apple apps ship the feature or leave the row out. Remove it from the mock; the plan already records scheduling as later.

### 4.7 Visibility and language as Form rows — Low

- The rows are fine on regular width. Language is a long `Picker(.menu)`: Pickers guidance says "very large set of items → list". Use `.pickerStyle(.navigationLink)` with search for the full list when it is more than ~12 entries.

---

## 5. Lists, settings, navigation bars

### 5.1 Back is a custom text capsule — Medium

- Where: `screens/Settings.svelte` (`icon="chevron.left"` + "Settings" glass button on About, Safari extension, Shortcuts), `F14/04-about-iphone.png`.
- Standard: Toolbars: "Use the standard Back and Close buttons … don't use a text label that says Back or Close". In SwiftUI a `NavigationStack` with `NavigationLink` supplies the standard back affordance (a chevron-only glass control in iOS 26 *(verify)*) plus swipe-from-edge. Hand-built back buttons lose the edge swipe, the long-press history menu and the system look.
- Change: model Settings sub-pages as `NavigationLink`s in a `NavigationStack`; render the standard back button in the kit (`NavigationBar` back variant: chevron-only glass circle) instead of a labelled capsule.

### 5.2 Large title alignment and bar spacing — Low (measured)

- Where: `kit/NavigationBar.svelte`. On `F8/05-accounts-tab-iphone.png` the large title starts about 44 pt from the screen edge while the list cells start at about 21 pt and the section header text at about 30 pt. System large titles share the content margin of the list (≈ 20 pt). The "+" glass circle floats well above the title with a tall gap. Fix the `.large-title` padding (it adds `--inset` on top of the bar padding) and tighten the gap between the bar and the large title.

### 5.3 Section header casing — Low *(verify)*

- Mocks render iOS section headers as small uppercase ("ON THIS IPHONE", "IMAGES", "SUGGESTIONS") and Mac headers in sentence case bold. Check against an iOS 26 simulator: grouped list headers changed look in iOS 26 and may no longer be forced uppercase. Whatever the OS does is the target; do not hand-uppercase, and use `Section("Header")` so Dynamic Type and casing come from the system.

### 5.4 Settings content and icons — Low

- `Settings.svelte` colours six row icons with unrelated colours (blue ×4, orange, green, grey). Colour is acceptable in the iOS Settings style, but HIG Sidebars/Color: make colour serve a purpose; use a single tint or monochrome symbols for rows whose icons do not carry meaning.
- The root has a catch-all section "More". Group by purpose: "Share Sheet" (enable steps), "Shortcuts", "Safari". The About row has a bullet subtitle ("Open source (MIT) · web app · version"); make it "About" and put that on the About page. HIG Settings: "Minimize the number of settings", "avoid using settings to ask for setup information"; the enable-in-Share-sheet help belongs in Help or onboarding, not as a first-class Settings row.

### 5.5 Dense row subtitles and Dynamic Type — Low

- Rows with title + two-line subtitle (Accounts, Composer reply) wrap at default size. Typography: use text styles (`.body` 17, `.subheadline` 15, `.footnote` 13, `.caption` 12); the kit uses fractional `em` values (0.7, 0.8, 0.85, 0.88, 0.92em) that do not map to a style. Add a token table mapping each kit text role to a text style and confirm layouts at AX3 with the action grid collapsing to one column.

---

## 6. App structure: tabs, sidebar, Mac chrome

### 6.1 "Post" is a tab — High (decision-driven)

- Where: `screens/AppHome.svelte` items (Open, Post, Accounts, Settings); `kit/TabBar.svelte`; plan "The app keeps Open a link and Post (tabs on iPhone, a sidebar on iPad and Mac)".
- Non-standard: HIG Tab bars: "Use a tab bar to support navigation, not to provide actions … If you need to provide controls that act on elements in the current view, use a toolbar instead." Composing is an action. Also "Accounts" and "Settings" as two separate tabs for configuration is more than a four-section app needs.
- Standard: [tab bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars), [toolbars](https://developer.apple.com/design/human-interface-guidelines/toolbars) ("Mail provides the essential New Message action in a toolbar button at the top of the Inbox").
- Change (same outcome, native shape): tabs "Open", "Accounts", "Settings" (three). "Post" becomes a `square.and.pencil` toolbar button on the Open tab (and on Accounts/Settings is not needed) that presents the composer as a full-height sheet, plus a File ▸ New Post ⌘N command on iPad and Mac, the Control Center control and the Shortcuts action the plan already has. On iPad/Mac the sidebar lists Open, Accounts (and Recent) with New Post in the toolbar. Owner decision O1.

### 6.2 Sidebar header shows the wordmark — Medium

- Where: `kit/Sidebar.svelte` (`<h2 class="title"><Mark/> tap</h2>`), `F8-5-ipad-light.png`.
- Standard: sidebars and windows are not titled with the app name (Toolbars quote above). Use `TabView { … }.tabViewStyle(.sidebarAdaptable)` so iPhone gets the floating bar and iPad/Mac get the system sidebar with a built-in toggle (HIG Tab bars/Sidebars: "a tab bar that adapts to a sidebar"). On the Mac, the sidebar sits under the traffic lights with no header; on iPad no header either. Keep the sidebar to the top-level destinations, with at most two hierarchy levels ([sidebars](https://developer.apple.com/design/human-interface-guidelines/sidebars)).

### 6.3 Mac: Settings is an in-window page, the menu bar is Safari's — High (iPad/Mac not finished)

- Where: `F14-1-mac-light.png` (a window titled "Settings" with the page inside it), `devices/Mac.svelte` menu bar ("FediTap File Edit View History Window Help"), `kit/Sidebar.svelte`.
- Non-standard: Settings guidance (macOS): "When people choose the Settings item in your app's … App menu, your custom settings window opens … Avoid adding settings buttons to a window's toolbar … Command–Comma". The plan already states a Settings scene; the mock shows an inline page. A History menu belongs to Safari; the menu bar guidance lists the order: App, File, Edit, Format, View, app-specific, Window, Help, "Always show the same set of menu items" (disable, don't hide), and "Make every toolbar item available as a command in the menu bar".
- Standard: [settings](https://developer.apple.com/design/human-interface-guidelines/settings), [the menu bar](https://developer.apple.com/design/human-interface-guidelines/the-menu-bar), [windows](https://developer.apple.com/design/human-interface-guidelines/windows).
- Change: a `Settings { TabView { General, Accounts, Safari, About } }` scene opened with ⌘, from FediTap ▸ Settings…, with the minimize and zoom buttons dimmed; Accounts management moves into its Accounts pane on the Mac. Menu bar: FediTap (About FediTap, Settings…, Services, Hide, Quit), File (New Post ⌘N, Open Link… ⌘L, Close), Edit (standard), View (Show/Hide Sidebar), Window, Help; remove History. Add Like/Repost/Bookmark/Follow under an app-specific "Post" menu with shortcuts for keyboard users (they are toolbar/button actions in the card, so they need menu items too). Safari's own menu bar in the host frame should read "Safari File Edit View History Bookmarks Window Help".

### 6.4 Mac window chrome — Medium

- The Open tab on Mac should be a normal window: toolbar with title (≤ 15 characters), a URL field in the toolbar or content, and toolbar items without bezels (Toolbars: "toolbar items don't include a bezel" on macOS). The mock's iPhone-style large title and glass "+" circle should not appear on Mac (the kit already hides large titles on Mac; check the remaining glass circles and `-webkit-` shadows). Buttons on Mac are push buttons; append an ellipsis only when they need more input (Buttons: "Append a trailing ellipsis to the title when a push button opens another window, view, or app"): "Add Account…", "Connect on This Mac…", "Open in FediTap" (no ellipsis, it opens the app directly).

---

## 7. Onboarding and sign-in

### 7.1 Welcome page is a feature tour with licensing fine print — Medium

- Where: `screens/Onboarding.svelte`, `F1/01-welcome-iphone.png` (three feature bullets, "Open source (MIT). No account with us, no tracking.").
- Non-standard: HIG Onboarding: "design a flow that's fast, fun, and optional"; "Postpone nonessential setup"; "Avoid displaying licensing details within your onboarding flow. Let the App Store display agreements"; "Keep onboarding content focused on the experience you provide." The App Store page already carries MIT and Data Not Collected.
- Standard: [onboarding](https://developer.apple.com/design/human-interface-guidelines/onboarding), [managing accounts](https://developer.apple.com/design/human-interface-guidelines/managing-accounts).
- Change: two steps, not three. (1) "Welcome to FediTap": one sentence and the connect field directly (the app cannot do anything without an account, so connecting is the first real task). (2) "Turn On FediTap in the Share Sheet" (see 7.2). Delete the feature list and the licence line; keep MIT in About and the App Store.

### 7.2 The Share-sheet enable step is a numbered how-to — Medium (platform-forced)

- Where: `Onboarding.svelte` enable page, `F1/06-enable-iphone.png`: three dense steps ("Scroll the app row to the end and tap More. Turn on FediTap. Then tap Edit Actions… and add FediTap to Favorites") and a fine-print teaser for a later version colliding with the list. HIG: "Teach through interactivity … where people can safely test an action", "context-specific tips instead of a single onboarding flow". iOS has no API to enable an extension, so some guidance is unavoidable.
- Change: put a real `ShareLink(item: sampleURL)` button on the page ("Try It"), so people open the genuine share sheet and enable FediTap there, then show a TipKit tip after the first manual share ("Move FediTap to Favorites"). Primary button "Continue", secondary "Skip" (not "Done" / "I'll do it later"); the later-version Safari teaser goes away. Setting row "Turn on in the Share sheet" remains as help.

### 7.3 Connect form: field-in-a-field, stretched CTA, chevron suggestions — Low

- Where: `screens/Connect.svelte`, `F1-2-ipad-light.png`. The text field is a bordered capsule inside a card (a second border inside the list cell); Continue is a 1,100 pt wide pill on iPad; suggestions show disclosure chevrons although tapping them starts sign-in rather than navigating.
- Standard: text fields in a `Form` row have no inner border; [text fields](https://developer.apple.com/design/human-interface-guidelines/text-fields) ("match the size of a text field to the quantity of anticipated text", validate when switching fields); disclosure chevrons imply a push ([lists and tables](https://developer.apple.com/design/human-interface-guidelines/lists-and-tables)).
- Change: `TextField("Server or handle", text:)` as a plain row with `.keyboardType(.URL)`, `.textContentType(.URL)`, `.textInputAutocapitalization(.never)`, `.autocorrectionDisabled()`, `.submitLabel(.go)`; "Continue" as a trailing toolbar `.confirmationAction` or a capped-width (≈ 480 pt) bottom button; suggestions without chevrons, behaving as `Button`s, with Mastodon-style `server.example` as the primary text. Keep: the plain-language errors, the "never sees your password" footer and the system sign-in alert + `ASWebAuthenticationSession` sheet (F1 steps 4–5 are faithful).

---

## 8. Copy, typography, colour, materials

### 8.1 Casing is sentence case; the system around it is Title Case — Medium

- Where: all of `screens/`: "Write a post", "Add photo", "Who can see it", "Turn on in the Share sheet", "Remove account", "Sync accounts with iCloud", tab labels, next to `SystemShareSheet.svelte`'s "Add to Reading List", "Edit Actions…".
- Standard: HIG Writing: "Choose a style for each UI element type and use it consistently"; Alerts: button titles use title-style capitalization; Menus: "To be consistent with platform experiences, use title-style capitalization". Apple's own buttons, menu items, navigation titles and tab labels are Title Case; messages, footers and informational text are sentence case.
- Change: adopt Title Case for buttons, menu items, nav titles, tab labels, section headers, row titles that are commands ("Write a Post", "Add Photo", "Remove Account…", "Turn On in the Share Sheet"); sentence case for descriptions, footers, alert messages, errors. Pick this once in the kit and document it in `apps/mocks/README.md`. Owner decision O5.

### 8.2 Liquid Glass used for content-layer CTAs and a glow — Low/Medium

- Where: `kit/Button.svelte` `glassProminent`, large "Continue", "Connect in FediTap", "Done" buttons with a blue drop-glow (`F1/01`, `F3/01`).
- Standard: [materials](https://developer.apple.com/design/human-interface-guidelines/materials): "Don't use Liquid Glass in the content layer … Use Liquid Glass effects sparingly", glass for "controls and navigation elements" floating over content. A large call-to-action in the middle of a screen is content; a bottom CTA that floats over scrolling content is acceptable as a control.
- Change: in-content CTAs `.buttonStyle(.borderedProminent)` with `.controlSize(.large)` and `.buttonBorderShape(.capsule)` (no custom glow shadow); glass styles only in the navigation/toolbar/tab layer and floating bottom bars. Cancel/Post in nav bars stay system-provided. Drop custom `backdrop-filter` surfaces such as `Toast` once the toast goes.

### 8.3 Accent, colours, radii — Low

- `--tint #0088ff`, `--red`, `--green`, `--orange` match the iOS 26 system palette; keep using system colours (HIG Accessibility: "Prefer system-defined colors"). Do not add a brand colour (the plan already says so). Card radius `--radius-card: 1.05em` (≈ 18 pt) is the iOS 17 grouped-list radius; iOS 26 uses larger concentric radii inside sheets and bars *(verify)* ([toolbars](https://developer.apple.com/design/human-interface-guidelines/toolbars): "standard buttons, text fields, headers, and footers have corner radii that are concentric with bar corners"). Prefer a single concentric-radius token derived from the sheet radius minus the inset.

### 8.4 Small hit regions — Medium

- Where: `Button size="small"` (Follow, Retry, Reconnect, View post, Remove quote `xmark`, trash, the ellipsis menu); `PostCard.svelte`, `Accounts.svelte`, `Composer.svelte`.
- Standard: Buttons: "a button needs a hit region of at least 44x44 pt"; Accessibility: "about 12 points of padding around elements that include a bezel … about 24 points … without bezel".
- Change: visually small, hit region large: `.contentShape(Rectangle())` with `.frame(minWidth: 44, minHeight: 44)`, or `.controlSize(.regular)`; in the mock, enlarge the click area with padding and keep the glyph small.

---

## 9. Accessibility

### 9.1 No Reduce Transparency, Increase Contrast, Reduce Motion — Medium

- Where: `kit/tokens.css`, `Toast.svelte`, `Sheet.svelte`, `TabBar.svelte`: no `prefers-reduced-transparency`, `prefers-contrast` or `prefers-reduced-motion` handling (`grep` finds none), and the sheet's `rise` animation, the progress spinners and the glass blur always run.
- Standard: [accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility) ("ensure it at least provides a higher contrast color scheme when … Increase Contrast"; "When this setting is active [Reduce Motion], ensure your app … reduce[s] automatic and repetitive animations"); [materials](https://developer.apple.com/design/human-interface-guidelines/materials) (regular glass adapts to these settings).
- Change: add the three media queries to the tokens (solid backgrounds, heavier separators, no spring or slide). In SwiftUI, use system components and `.glassEffect` so these adapt; test custom overlays with the three settings on. Add these toggles to the gallery toolbar next to Dynamic Type.

### 9.2 VoiceOver and keyboard — Medium

- Long-press menus must have an accessible path: add `.accessibilityAction(named: "Like as …")` per account (or rotor actions), because VoiceOver users cannot long-press a button the same way. Avatar-only controls (3.1) need name + handle labels; the "!" badge needs "Session ended". Announce status changes (2.2). The counter (4.4) needs announcements. On iPad and Mac, Full Keyboard Access and shortcuts: ⌘N new post, ⌘L like, ⌘R repost, ⌘B bookmark (or ⌘D), ⌘⏎ post, Esc close; list them in the menu bar (6.3). The kit's `:focus-visible` outline is a good start; on iPad avoid keyboard-navigable buttons beyond what Full Keyboard Access gives ([keyboards](https://developer.apple.com/design/human-interface-guidelines/keyboards)).
- Color-only states: the pale-blue/blue difference between Like states (2.1) fails "Avoid relying solely on different colors".

---

## 10. Safari extension popup (F16) and system mimics

### 10.1 The popup repeats the app's brand and shows developer text — Medium

- Where: `screens/SafariPopup.svelte` (`⁂ tap` header, a line "Icon: Found on this page"), `F16/03-found-on-page-iphone.png` (actions are cut off at the bottom of the sheet, three narrow buttons in one row).
- Non-standard: the system already shows the extension's name and icon above the popup on iPhone and as the anchor on Mac; the "Icon: …" line reads as a design note. The popup is HTML, so SwiftUI rules do not apply, but it should look like system controls: `-apple-system` font, `color-scheme`, system colours, ≥ 44 px targets, `prefers-reduced-motion`.
- Change: remove the wordmark and the "Icon:" line from the popup body (the state is in the headline and the toolbar badge, with a text alternative for the icon's accessible name). Stack actions as a vertical list or a 2 × 2 grid with 44 px minimum height; make the card scroll under a fixed bottom action area. Use native-looking inset list styling, not bordered web buttons, to match Safari's own popovers.

### 10.2 System UI the mocks imitate — Low

- `kit/SystemShareSheet.svelte` draws rows with trailing chevrons (the system uses trailing SF Symbols), an emoji thumbnail, and a blue ring around the FediTap tile. Fine as an illustration; label it "System UI, illustrative" in the gallery notes so reviewers do not judge the app by it.
- Device frames: iPhone, status bar and Dynamic Island look right. iPad status bar shows only the time (iPadOS 26 shows time and date at the leading edge); the Mac menu bar's Apple logo is a plain black circle and Safari's menus lack Bookmarks. Cosmetic only.

---

## 11. Things already native (keep)

- Cancel leading / Post trailing and prominent in the composer; a disabled Post until valid; a spinner inside Post while sending (Buttons: "display an activity indicator within a button").
- Inset grouped lists, switch toggle in a row with label and footer for iCloud sync ([toggles](https://developer.apple.com/design/human-interface-guidelines/toggles): "Use the switch toggle style only in a list row").
- `Picker(.menu)` rows with the up/down chevron; floating tab bar with a selected lens; `ContentUnavailableView` for empty and signed-out states; account removal as a destructive confirmation dialog with Cancel; the system alert before `ASWebAuthenticationSession`; plain-language error copy that names the problem and next step; Dynamic Type switch in the gallery; tokens for light and dark that follow system colours.

---

## Prioritised fix list for the next implementation agent

Do these in order; each is small enough for one commit.

1. **Sheet buttons** (1.1, 5.1): card state gets a leading `xmark` Close and no text Done; results step gets Done trailing; replace hand-built back capsules with a kit back button. Files: `ShareExtension.svelte`, `Composer.svelte`, `Settings.svelte`, `kit/NavigationBar.svelte`, `kit/Button.svelte`.
2. **Remove the toast and Undo** (2.2): flip the toggle, add the "Liked as …" caption row, per-action haptic/announcement notes in the step `notes`, failures inline with Retry. Files: `kit/Toast.svelte` (delete), `ShareExtension.svelte`, `AppHome.svelte`, `SafariPopup.svelte`, `world.svelte.js` toast state, flows F2, F12.
3. **Toggle styling** (2.1, 2.4): filled symbol plus tint for on, never `borderedProminent` for state; one `Grid` layout that stacks at large Dynamic Type; fix Mac orphan. Files: `ActionRow.svelte`, `Button.svelte`.
4. **Symbols** (2.3): rename to real SF Symbol names, verify in the SF Symbols app, drop the emoji. Files: `kit/Icon.svelte`, callers.
5. **Account menu** (3.1) and **Menu with primary action** (2.5): avatar menu in the toolbar; unavailable items hidden; per-account `Toggle` items; TipKit note replaces the repeated sentence. Files: `AccountSwitcher.svelte`, `ActionRow.svelte`, `kit/ContextMenu.svelte`, `TargetView.svelte`, `Accounts.svelte` footer.
6. **Composer keyboard and accessory bar** (4.1, 4.4, 4.7): show the keyboard in compose steps; move visibility, language, photos, counter into the bar. Files: `Composer.svelte`, `kit/TextEditor.svelte`, `devices/IPhone.svelte` (keyboard frame), flows F4, F5, F6, F11, F15.
7. **From row and attachments** (4.2, 4.3): pushed multi-select with footer notes; thumbnail strip with ALT badge and an alt-text sheet. Files: `FromRow.svelte`, `Composer.svelte`, `kit/Thumb.svelte`.
8. **Tabs and compose action** (6.1): three tabs plus a compose toolbar button; sidebar without wordmark (6.2). Files: `AppHome.svelte`, `kit/TabBar.svelte`, `kit/Sidebar.svelte`, plan text.
9. **Accounts list** (3.2, 3.3): detail page, swipe actions, one Add control. Files: `Accounts.svelte`, new `AccountDetail.svelte`.
10. **Dialogs** (1.5, 1.6): confirmation dialog on close-while-sending and on Cancel with text; remove the "Open in FediTap?" alert. Files: `ShareExtension.svelte`, `kit/Alert.svelte`, `world.svelte.js`.
11. **Mac and iPad structure** (1.4, 6.3, 6.4): Settings scene, menu bar, popover without Done, standard window chrome and sidebar (after the sidebar regression is fixed). Files: `devices/Mac.svelte`, `Settings.svelte`, `AppHome.svelte`, `SafariHost.svelte`.
12. **Onboarding** (7.1–7.3): two steps; Try It via `ShareLink`; Connect form cleanup. Files: `Onboarding.svelte`, `Connect.svelte`, F1.
13. **Copy** (8.1): Title Case pass over buttons, menu items, titles; document the rule. All screens, README.
14. **Accessibility** (8.4, 9.1, 9.2): hit regions, media queries, VoiceOver actions, shortcuts in the menu bar. `tokens.css`, kit buttons, notes in flows.
15. **Polish** (3.4, 4.5, 4.6, 5.2–5.5, 8.2, 8.3, 10): the Low items.

## Decisions for the product owner

- **O1 Where compose lives.** Options: (a) Post as a tab (current); (b) compose as a toolbar button on Open plus ⌘N and the Control Center control. Recommend (b): the tab bar is for navigation (HIG Tab bars), and it frees a tab. Cost: a little less prominence for writing, mitigated by the toolbar glass button and Shortcuts/Control Center.
- **O2 Post-send undo.** Options: (a) no undo, the Results list is the confirmation and Delete lives in the app's Recent; (b) a Mail-style "Undo Send" window. Recommend (a). Likes and boosts undo by toggling. A delayed send complicates the extension's short lifetime.
- **O3 Account choice in the card.** Options: avatar `Menu` in the toolbar (recommended), a labelled row "As @mira@social.example ⌄", or the current avatar strip. The menu handles 2 to 10 accounts and is the pattern users know.
- **O4 Action buttons: labelled or icon-only.** Recommend labelled buttons in the Share card (four large, discoverable actions, plain English) and icon-only compact rows wherever the post is listed in the app (Recent, profile posts), as Fediverse clients do.
- **O5 Capitalisation.** Recommend Title Case for buttons, titles, menu items and tab labels and sentence case for descriptions, matching Apple's own UI. The alternative (sentence case everywhere, as Mastodon and many apps do) is valid under HIG if applied consistently but will sit oddly beside system chrome like the share sheet.
- **O6 Share extension UI.** Keep the custom SwiftUI card (recommended) but mimic the system composition view in compose states; or adopt `SLComposeServiceViewController` for composing (system chrome for free, less control over the From row, accessory and image alt UI). Recommend custom.
- **O7 Signed-out extension.** Before accepting "sign-in only in the app", try `ASWebAuthenticationSession` from the extension on iOS 26 and macOS 26; if it works, the extension can connect in place and the "Connect in FediTap" detour disappears. If it does not, keep the current design and use the inline fallback copy.
- **O8 Preview while signed out.** Recommend showing the public post (fetched from its own server, no token) with the actions disabled and one "Connect an Account" row, following HIG "Delay sign-in for as long as possible". The cost is one anonymous request to the post's server.
- **O9 Settings.** Recommend a standard Mac Settings scene with panes (General, Accounts, Safari, About) and, on iPad, Settings as the last sidebar item; on iPhone keep it as a tab. Accounts moves inside Settings on the Mac only.
- **O10 Onboarding length.** Recommend two steps (connect; enable and try the Share sheet) and no feature list or licence line; the alternative is a single connect step with the enable guidance as a TipKit tip after the first connection.
- **O11 Share card detents.** If the extension can request a medium detent, use medium for the card and large for composing; otherwise accept the full-height card and hide the grabber.

## Applied

Applied to `apps/mocks` on branch `claude/optimistic-goodall-bfofhw`, in fix-list order. Plan decisions (`docs/plans/native-apple-apps.md`) won where they differed. Checks: `npm run check` 0 errors and 0 warnings; `npm run build`; screenshot `--check` on all devices, light and dark, plus `--dt xxxLarge` on iPhone and iPad, no errors or overflow.

1. **Sheet buttons**: done. Leading xmark Close or Cancel, trailing Post or Done, chevron-only back buttons, grabber off by default.
2. **Remove toast and Undo**: done. `Toast` deleted; actions toggle, with a caption under them and an inline failure with Retry. Haptic and VoiceOver notes are in the flow notes.
3. **Toggle styling and action grid**: done. Filled symbol, per-action tint, 2×2 on phone, one row when wide, one column at accessibility sizes (container query in em).
4. **Real SF Symbol names**: done. Kit renamed and redrawn; unknown names log an error; no emoji.
5. **Account menu and menu with primary action**: done. Avatar `Menu` in the toolbar (2+ accounts), per-account items with checkmarks on each action.
6. **Composer keyboard and accessory bar**: done. Drawn iPhone keyboard, accessory bar with photo, visibility, language and characters left; discard dialog on Cancel.
7. **From row and attachments**: done. One-line From row pushing "Post From"; thumbnails with ALT badge and an image-description screen.
8. **Tabs and compose action**: done. iPhone tabs Open, Recent, Settings; compose is a toolbar button plus ⌘N; iPad sidebar Open a Link, Recent, then Settings.
9. **Accounts list**: done. Lives inside Settings (iOS) and as a Settings pane (Mac); rows link to an account page with Sign Out and Remove Account.
10. **Dialogs**: done. "Still Sending" and Remove Account use standard alert/confirmation styling; the "open in app" alert was removed.
11. **Mac/iPad structure**: done on top of the earlier iPad/Mac pass (empty sidebar, menu bar, Dock, Settings window were already in place and skipped). Added the Post menu, Mac sidebar without Accounts, and Handoff that continues the draft.
12. **Onboarding**: done. Two steps with a Try It button; no feature list or licence line.
13. **Copy**: done. Title Case for buttons, titles, menu items and tab labels, sentence case elsewhere; rule documented in `apps/mocks/README.md`. Section headers are no longer all caps (iOS 26 behaviour, verify).
14. **Accessibility**: partly done. 44 pt hit regions, `aria-pressed` toggles, `aria-live` status, container-query layout at accessibility text sizes, VoiceOver notes in flows. Not done: gallery switches for Reduce Motion, Increase Contrast and Reduce Transparency, and the `--t-footnote`/`--t-subhead` type tokens (components use fallbacks).
15. **Polish**: mostly done (Safari popup without wordmark, plain list icons, status line, large-title alignment). Not done: a review of `Window.svelte`/`Pane.svelte` chrome beyond what the screenshots show; `PostCard` accepts `disabled` but its Follow button ignores it (the signed-out card is shown compact).

Screenshots: only light images are committed (`-dark.png` removed); dark mode is in the live gallery. Items marked "(verify)" in the review (grouped header casing, `.toolbarTitleMenu`, `.menuActionDismissBehavior`, medium detent in extensions) are unconfirmed on a device.
