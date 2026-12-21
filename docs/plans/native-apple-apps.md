# Native apps for iPhone, iPad and Mac

Goal: a native FediTap for iOS, iPadOS and macOS that lives in the system Share sheet and keeps people signed in for good. The web app proved the idea (act on a Fediverse link from the page you found it on); the native app removes its two weak points: the Apple Shortcut detour through Safari, and sign-ins lost to Safari's storage rules and the separate Home Screen web app storage.

This plan holds the product decisions, the mocks, the app's architecture and the todos. Work starts with the interactive mocks in [`apps/mocks`](../../apps/mocks/README.md); the Swift build follows once the flows are reviewed.

## Product

### Who it's for

People with a Fediverse account (Mastodon and the other Mastodon-API servers, WordPress with ActivityPub, other ActivityPub C2S servers) who find posts and articles outside their own client: in Safari, a newsletter, a feed reader, a chat. They want to like, repost, bookmark, reply to or follow what they see, or post a link about it, without copying links or switching apps.

### What the native app adds over the web app

1. **A real Share sheet action.** FediTap appears in the Share sheet of every app, on iPhone, iPad and Mac, and does the job inside the sheet. No Shortcut to install, no permission prompt, no Safari round trip.
2. **Sign-in that stays.** Tokens live in the Keychain, shared by the app and its extensions. They are not cleared by Safari's storage limits, and the app and the Share sheet always agree on who is signed in.
3. **Reuse the server's browser session.** Sign-in uses `ASWebAuthenticationSession` with the shared Safari session, so someone already signed in to their server in Safari approves with one tap.
4. **Share more than links.** Photos and selected text from any app become a new post with images and their descriptions, or a quote of the selection under a link.
5. **System integration.** App Intents (Shortcuts, Siri, Spotlight, the Action button), a Control Center control for Write a post, Handoff of a draft between devices, and on the Mac the Share menu, Services and `web+` link handling.

### Principles (carried from the web app)

- Show the thing first, then the actions. Nothing is sent until a button is pressed.
- Every action says what happened and as which account, and offers Undo where the server allows it.
- Native first: system components, Liquid Glass, Dynamic Type, VoiceOver, keyboard and pointer on iPad and Mac. No custom chrome, no brand colour beyond the accent.
- Private: no backend, no analytics, no third-party code. Remote content is plain text; images only from the post's own server, loaded on demand.

### Decisions

- **One-time price, open source.** Paid upfront on the App Store, US$8.99 (the price point nearest the US$9 target; US$9.99 is the alternative), as one **universal purchase** for iPhone, iPad and Mac, with Family Sharing. No in-app purchases, subscriptions, ads or tracking; the privacy label is *Data Not Collected*. The source is public in this repository and anyone may build it themselves. The free web app is the trial: the App Store page and the web app link to each other. Paid upfront needs no StoreKit code and no unlock state, which keeps the app honest and small.
- **Minimum OS 26** (iOS, iPadOS and macOS 26), so the app uses Liquid Glass, the current SwiftUI and App Intents without fallbacks. Greenfield, per `AGENTS.md`.
- **Tokens stay on the device; the account list syncs.** Tokens are in the Keychain (`kSecAttrAccessibleAfterFirstUnlock`, an access group shared with the extensions), never synced, because ActivityPub refresh tokens rotate and two devices would invalidate each other. The list of accounts (handle, server, avatar URL, server kind) syncs through iCloud (`NSUbiquitousKeyValueStore`), so a new device shows every account with one-tap **Connect on this iPad**. Turning sync off is a setting.
- **The Share extension does the work.** It loads the link, shows the post and acts on it, including Reply and Write a post with images. The app is for sign-in, settings, writing at length and history.
- **Sign-in happens in the app.** Share extensions can't present `ASWebAuthenticationSession` reliably, so a signed-out extension shows the shared link with **Open FediTap to connect**, and the app returns to the same link after sign-in. To verify on device: whether the extension can open the containing app on iOS 26 (it can on macOS); if not, the extension says *Open FediTap from your Home Screen*.
- **Feature parity target is today's web app**: Like, Repost, Bookmark (Mastodon API), Reply, Follow, Mention, Write a post with up to four images and descriptions, visibility, language, several accounts, recent posts of a profile, server links, Undo, drafts that survive. Anything new beyond the native list above is out of scope for 1.0.
- **Server compatibility is the web app's**: the same discovery order (ActivityPub client API first, then Mastodon API) and the same supported servers table in the README.

### Open questions for the owner

- Price point: US$8.99 or US$9.99.
- The repository has no license file yet; open-sourcing a paid app needs one (MIT or Apache-2.0 for maximum reuse, GPL-3.0 or MPL-2.0 to keep forks open). Apple's terms are compatible with MIT, Apache and MPL; GPL apps on the App Store are contested.
- App Store name: "FediTap" (the `⁂tap` mark stays the icon and in-app wordmark, since the name must be searchable).
- Whether iCloud account-list sync is on by default (proposed: on).

## User flows

The mocks show each of these as a step-by-step flow, on every device it applies to. IDs are used in the mocks and in notes.

| ID | Flow | Devices |
|---|---|---|
| F1 | **First launch**: what FediTap does, connect the first account, enable it in the Share sheet | all |
| F2 | **Share a post, signed in**: Safari › Share › FediTap › post card › Like › Liked, Undo › Done | all |
| F3 | **Share before connecting**: the extension keeps the link, sends you to the app, sign-in, back to the post | iPhone, Mac |
| F4 | **Reply from the Share sheet**: composer in the sheet, visibility, language, character count, send, failure keeps the draft | all |
| F5 | **Share an article that isn't a Fediverse post**: Write a post with this link, quoted selection, the author's `fediverse:creator` mention | all |
| F6 | **Share photos**: from Photos to a new post with images and descriptions, too many or too large images | iPhone, iPad |
| F7 | **Profile link**: profile card, Follow, Follow requested, recent posts, Mention | all |
| F8 | **Several accounts**: switch in the sheet, add an account, remove, Acting as | all |
| F9 | **A new device**: accounts arrive from iCloud, Connect on this Mac with one tap | iPad, Mac |
| F10 | **Session ended**: a revoked token in the extension and in the app, reconnect keeps the action | all |
| F11 | **Write a post in the app**: compose with images, drafts, Handoff to the Mac | all |
| F12 | **Problems**: no network, server refuses, link isn't on the Fediverse, server not supported | all |
| F13 | **System integration**: Shortcuts actions, Control Center control, Action button, Spotlight; on the Mac Share menu, Services and `web+` links | iPhone, Mac |
| F14 | **Settings and about**: accounts, defaults (visibility, language), iCloud sync, open source and the web app, support | all |

## Mocks

Interactive HTML mocks in [`apps/mocks`](../../apps/mocks/README.md), built for this project rather than adapted from another one. Their job is to settle the flows and the UX before any Swift is written, and to act as the spec for it.

Architecture (decided):

- **Flows are the unit.** The gallery lists the flows above; each is a sequence of steps, and each step names the device, the screen state, what the person does next and the UX notes behind it. Every step is also freely clickable, and the URL holds the flow, step, device and appearance, so a step can be linked.
- **Screens are written once and adapt, as SwiftUI does.** A screen reads the size class (compact or regular) and idiom (touch or Mac) and never branches per device for content. The iPhone, iPad and Mac versions of a screen come from one component, so the mock tests the same adaptive layout the app will have.
- **A small native component kit** draws the system parts (navigation bar, inset grouped list, Liquid Glass buttons and toolbars, sheets with detents, menus, alerts, text editor, tab bar and sidebar, the system Share sheet and the sign-in browser). Each kit component names its SwiftUI counterpart, so the mock reads as a component spec.
- **Device frames are only frames.** iPhone, iPad (full screen and Split View), Mac (a desktop with Safari and the Share menu). Light and dark.
- **One simulated model** (accounts, servers, fixture posts and profiles, action states, network conditions) drives every screen, so liking a post in the iPhone Share sheet shows as Liked in the iPad app.
- **Screenshots** of every flow step are generated with Playwright into `docs/native/mocks/` and listed in `docs/native/mocks.md`.

## App architecture (for the build)

- **Swift 6.2, strict concurrency, SwiftUI with Observation, Swift Testing.** No third-party dependencies.
- **`FediTapKit`**, a Swift package with everything that isn't UI: models, discovery, the ActivityPub C2S and Mastodon API clients, OAuth with PKCE, the account store, drafts, image preparation. System-only parts (Keychain, `ASWebAuthenticationSession`, iCloud) sit behind protocols so the package's logic tests run with `swift test`, including on Linux in CI. It ports the logic in `src/lib/` and its tests, not the Svelte state.
- **Targets**: the app (one multiplatform target for iPhone, iPad and Mac), a Share extension (iOS and macOS), App Intents in the app, and a widget extension for the Control Center control. An app group and a Keychain access group are shared by all of them.
- **Project**: an Xcode 26 project with folder-synchronised groups under `apps/apple/`, so files added on disk need no project edits.
- **Release**: universal purchase, App Store Connect, TestFlight for the owner's real-device checks.

## Todos

- [ ] Mocks: foundation (model, kit, device frames, gallery) and the iPhone flows
- [ ] Mocks: iPad (regular size class, sidebar, Split View) and Mac (Share menu, Services, `web+` links, Settings window)
- [ ] Mocks: screenshots in `docs/native/mocks/` and `docs/native/mocks.md`
- [ ] Owner review of the flows and the open questions
- [ ] `FediTapKit` with tests ported from `src/lib`
- [ ] App, Share extension, intents and control
- [ ] Real-device checks (owner): sign-in round trip, extension memory, opening the app from the extension, each supported server
- [ ] App Store listing, privacy label, license
