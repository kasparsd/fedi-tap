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
- Every action says what happened and as which account, and pressing a done action again undoes it where the server allows it.
- Native first: system components, Liquid Glass, Dynamic Type, VoiceOver, keyboard and pointer on iPad and Mac. No custom chrome, no brand colour beyond the accent.
- Private: no backend, no analytics, no third-party code. Remote content is plain text; images only from the post's own server, loaded on demand.

### Decisions

- **One-time price, open source.** Paid upfront on the App Store, US$9, as one **universal purchase** for iPhone, iPad and Mac, with Family Sharing. No in-app purchases, subscriptions, ads or tracking; the privacy label is *Data Not Collected*. The source is public in this repository and anyone may build it themselves. The free web app is the trial: the App Store page and the web app link to each other. Paid upfront needs no StoreKit code and no unlock state, which keeps the app honest and small.
- **Minimum OS 26** (iOS, iPadOS and macOS 26), so the app uses Liquid Glass, the current SwiftUI and App Intents without fallbacks. Greenfield, per `AGENTS.md`.
- **Tokens stay on the device; the account list syncs.** Tokens are in the Keychain (`kSecAttrAccessibleAfterFirstUnlock`, an access group shared with the extensions), never synced, because ActivityPub refresh tokens rotate and two devices would invalidate each other. The list of accounts (handle, server, avatar URL, server kind) syncs through iCloud (`NSUbiquitousKeyValueStore`), so a new device shows every account with one-tap **Connect on this iPad**. Sync is on by default; turning it off is a setting.
- **The Share extension does the work.** It loads the link, shows the post and acts on it, including Reply and Write a post with images. The app is for sign-in, settings, writing at length and history.
- **Sign-in happens in the app.** Share extensions can't present `ASWebAuthenticationSession` reliably, so a signed-out extension shows the shared link with **Open FediTap to connect**, and the app returns to the same link after sign-in. To verify on device: whether the extension can open the containing app on iOS 26 (it can on macOS); if not, the extension says *Open FediTap from your Home Screen*.
- **Feature parity target is today's web app**: Like, Repost, Bookmark (Mastodon API), Reply, Follow, Mention, Write a post with up to four images and descriptions, visibility, language, several accounts, recent posts of a profile, server links, undoing an action, drafts that survive. Anything new beyond the native list above is out of scope for 1.0.
- **Server compatibility is the web app's**: the same discovery order (ActivityPub client API first, then Mastodon API) and the same supported servers table in the README.

### What happens where: the Share card, the Safari extension and the app

The rule: **anything about the one thing in front of you happens where you found it; anything about your accounts, your history or a longer task happens in the app.** An extension acts on one link (or one set of photos), then closes. It never browses: tapping the author, a reply or a thread opens the app.

The limits behind the rule:

- An iOS Share extension has a tight memory limit (about 120 MB) and is ended as soon as its sheet closes; work still running is lost.
- `ASWebAuthenticationSession` is meant for apps; in an extension it can't be relied on. So connecting an account always happens in the app.
- On iOS an extension has no supported way to open its own app. The Mac can (`NSWorkspace`). So iOS copy must work even if "Open FediTap" can't open it for you; to verify on device.
- A Safari Web Extension's popup is HTML and JavaScript, not SwiftUI. It talks to a native handler in the same app bundle (`SafariWebExtensionHandler`, native messaging) that reads the shared Keychain and makes the requests. Tokens never enter the extension's JavaScript or the page.

| Interaction | Share card | Safari extension | App only |
|---|---|---|---|
| Preview the post, profile or article, with images | ✓ | ✓ | |
| Like, Repost, Bookmark, Follow (press again to undo) | ✓ | ✓ | |
| One action card per connected account | ✓ | ✓ | |
| Reply, mention | ✓ | ✓ | |
| Write a post with the link, a quoted selection or the author's mention | ✓ | ✓ | |
| Post with up to four photos and descriptions | ✓ (from Photos, Files, screenshots) | | |
| Post to several accounts (From row) | ✓ | ✓ | |
| Results of what you just did, Retry | ✓ (until the sheet closes) | ✓ | Recent keeps them |
| Show that a page is on the Fediverse (toolbar badge) | | ✓ (opt-in) | |
| Take over a foreign server's "remote interaction" dialog (Follow, Favourite on a server you're not on) | | ✓ (opt-in) | |
| Open `web+activitypub:` and other `web+` links | | ✓ in Safari | ✓ as the URL handler |
| Open the author, a thread or recent posts beyond the first few | | | ✓ (Open in FediTap) |
| Connect an account, reconnect after a session ended | | | ✓ |
| Remove an account, iCloud sync, defaults, about | | | ✓ |
| Drafts list, longer writing, Handoff | | | ✓ |
| Finish a post whose sheet was closed while sending | | | ✓ |
| Onboarding: turn on the Share sheet action and the Safari extension | | | ✓ |

Details:

- **Sending from the Share card.** The sheet stays open with progress until the post (and its image uploads) is accepted, then shows the result. Closing it early saves the draft to the shared outbox and says "FediTap will finish this when you open it". The app finishes it on next launch and lists it in Recent. No background-upload chains: they would wake the app, not the extension, and are hard to make reliable.
- **Signed out or session ended in an extension.** It keeps the link and the pending action and shows "Connect in FediTap". After connecting, the app opens the same link with the action ready to press (never sent automatically).
- **The Safari extension is the Share card for the current tab**, one tap from Safari's toolbar on the Mac and from the page menu on iPhone and iPad. By default it needs no website access (`activeTab`): it reads the tab's address only when opened. Detection (badge) and the remote-interaction takeover need access to all websites, which Safari asks about with a strong warning, so they are an opt-in in the extension's settings, explained in the app.
- **The extension's first job is to say what the page is on the Fediverse.** Before any action, the person needs to know whether FediTap found a Fediverse object for this address, what it is, and how it found it. [FediFox](https://github.com/pfefferle/fedifox) (MIT, by the author of the WordPress ActivityPub plugin, Firefox only) does this with a ⁂ in the toolbar that turns purple when the page has an ActivityPub version. FediTap follows the same idea and the same spec ([ActivityPub HTML Discovery](https://swicg.github.io/activitypub-html-discovery/): `<link rel="alternate" type="application/activity+json">`), and adds the Mastodon-API servers FediFox leaves out. Safari is the gap FediFox doesn't fill, so FediTap doesn't need a Firefox or Chrome version.
- **The states the icon and the popup show**, always as words in the popup, never only as a colour:

  | State | Toolbar icon | Popup header |
  |---|---|---|
  | Not checked (no website access, popup not opened yet) | ⁂ grey | n/a |
  | Checking | ⁂ grey, pulsing | "Checking this page…" |
  | Found on the page (discovery link, or the address is an ActivityPub object) | ⁂ accent, badge P (post) or @ (profile) | "Post by @author on blog.example. Found on this page." |
  | Found through your server (no discovery link; your server's search resolved it) | ⁂ accent | "Post by @author. Found through social.example." |
  | Only the author is on the Fediverse (`fediverse:creator`) | ⁂ half accent | "This article isn't on the Fediverse. Its author is: @author." Follow, Mention, Write a post with this link |
  | Not on the Fediverse | ⁂ grey | Nothing to act on here. Write a post with this link |
  | Couldn't check (offline, server refused, timed out) | ⁂ grey with ! | The reason and Try again |
  | Already acted on (shown after a check) | badge ✓ | "Liked" on that account's row |

- **Passive detection never asks your server.** With all-websites access, the extension looks only at the page itself (its discovery link, its `fediverse:creator` meta tag, and the linked ActivityPub document on the same site). Asking your own server about an address (Mastodon search, the ActivityPub proxy) tells it what you are reading, so it happens only when you open the popup. The popup says which way the post was found, so "Found through social.example" also tells the person their server was asked.
- **The Share card shows the same line.** "Found on this page" or "Found through social.example" under the card, so the two extensions explain themselves the same way and a wrong match is easy to spot.
- **Also from FediFox, for the Mac:** Like on the Fediverse, Repost on the Fediverse and Copy Fediverse link in the page's context menu; `web+` and `acct:` links in Safari open the popup over the current page. To verify: how visible the per-tab icon state is on iPhone and iPad, where extension icons sit inside Safari's page menu.
- **The popup reuses the web app.** Its HTML and the web app's Svelte components can share code, with requests going to the native handler instead of `fetch`. The look follows the web app, inside Safari's popover.
- **Release order.** Share extension in 1.0. Safari extension in 1.1, designed now so the card, wording and native handler are the same; seeing at a glance that a page is on the Fediverse, and taking over the remote-interaction dialog, are the reasons to build it.

### Several accounts: posting to more than one, without becoming a scheduler

With the Share sheet, photos and several accounts, FediTap edges toward a Buffer-style tool that posts to many accounts. It supports that where it helps, but it stays an app for native Fediverse actions. Reacting to what you see comes first; posting to several accounts is a choice inside the composer, not a separate product with a queue, a calendar or analytics.

- **One action card per account, no account switcher.** Under the post, each connected account has its own card: its avatar, name and handle as the header, then the actions that account's server supports (Like, Repost, Bookmark only on Mastodon-API servers, Reply, Follow) with that account's own state for this post ("Liked", "Following"). Scrolling is cheap on iOS, so every account is one tap away and nothing is hidden behind a menu or a long press; it also shows at a glance which of your accounts already acted. The most recently used account's card comes first. Each card looks the post up through its own server, so cards load and fail independently ("Couldn't reach tiny.example", Retry), and an account whose session ended shows Connect in FediTap in its card. There is still no "do it as all accounts" button: repeating a like from several accounts reads as spam. Cards are protocol-neutral: an account carries its network (Fediverse, later atproto), its server kind and a capabilities object (actions, images, visibilities, character limit and counting rule), the card reads only that, and a card whose network cannot resolve the shared link says "Not available to this account" with a short reason and, where it makes sense, Post Link.
- **The composer has a From row.** At the top of the composer, the selected accounts as avatar chips (like the From field in Mail). It starts with the current account only. Tapping it opens a multi-select list (`List` with selection) of the connected accounts. The choice is not remembered between posts, so posting to several accounts is always deliberate.
- **One text, the strictest rules.** With several accounts the character counter counts against the smallest limit and names it ("480 of 500, social.example"). A feature an account lacks is said under the From row, not hidden: "Images won't go to blog.example" with a choice to drop that account. Visibility offers only what every selected account supports. Writing a different text per account is out of scope.
- **Results per account.** After Post, a list of the accounts with Posted (and View post) or Failed with Retry. A partial failure keeps the draft for the accounts that failed, and only for them.
- **Replies come from one account**, the one that sees the post; a reply is a conversation, not a broadcast.
- **Scheduling is later, and only where the server does it.** There is no FediTap backend and iOS can't promise to wake an app at a set time, so the app will never hold a queue of its own. Mastodon-API servers keep scheduled posts themselves (`scheduled_at`); a later version may offer Schedule for those accounts and list what is scheduled on the server. It is not in 1.0, and the mocks mark it as later.
- **The app's structure doesn't change for it.** No accounts-per-column layout, no queue tab. The app has Open a link and Recent (tabs on iPhone, a sidebar on iPad and Mac) and Settings, with writing a post as a compose button in the toolbar, plus a short **Recent** list of what you posted and did from this device, so the results above have somewhere to live after the sheet closes.

### Decided while building the mocks

- **Image descriptions are asked for, not required.** Post stays enabled without them; each image without one shows "Add a description" and the composer says why once.
- **Posting to an account that can't take images sends the text only**, and its result says "Posted without images". The warning under the From row offers to remove that account first.
- **Character counting follows each server's rules**: on Mastodon-API servers a link counts as 23 characters and a mention counts only its user name, as Mastodon does; elsewhere every character counts.
- **A shared selection is posted as a quote in text** (the selection in quotation marks, then the link). Native quote posts are a later composer follow-up, as in the web app's roadmap.
- **No notifications in 1.0.** A post left in the outbox is finished on the next launch and listed in Recent. Asking for notification permission just for that isn't worth it.
- **Shortcuts actions ship in 1.0** (they are cheap with App Intents) but are not part of onboarding. Handoff of a draft ships if it stays a small `NSUserActivity`; it is cut first if time is short.
- **To verify on device:** whether the iOS Share extension can open the app; how Safari on iPhone and iPad shows an extension's per-tab icon; whether a content script can take over `web+` link clicks in Safari (it has no `registerProtocolHandler`).

### Platform conventions (from the HIG review, 2026-12-21)

[The HIG review](../research/native-hig-review.md) found the structure native and about a dozen non-standard choices. Decided:

- **Compose is an action, not a tab.** iPhone tabs: Open, Recent, Settings. Writing a post is a compose button in the toolbar, ⌘N, the Control Center control and Shortcuts.
- **No toasts and no Undo button.** Like, Repost, Bookmark and Follow are toggles: pressing again undoes. Confirmation is the filled symbol and tint, a haptic and a VoiceOver announcement (the account's own card says who acted; a state line appears only when it adds something, such as "Follow requested, waiting for approval"). Failures show inline with Retry. A sent post has no Undo Send; the results list is the confirmation and Delete lives in Recent.
- **Sheets follow the standard placement:** Close (xmark) leading in the navigation bar of the Share card.
- **Composers keep the system placement:** Cancel leading and Post trailing (the prominent button) in the navigation bar, as in Mail and Messages. The owner would rather have them near the keyboard, but chose the convention people expect over reach. On the Mac, Esc cancels and ⌘↩ posts.
- **A reply shows the original post exactly as the post card above the action cards**, the same component, so the person recognises it; "Replying as @account" is a footer under the text area. A reply is its own screen pushed in the same navigation stack (not inline in a card and not a docked reply bar), so images, visibility and language have room.
- **Accounts are not chosen at all when acting**: each has its own action card under the post (see Several accounts). The composer's From row is the only account picker, for posting.
- **Action buttons are labelled in the Share card** and icon-only where posts are listed in the app.
- **Title Case** for buttons, titles, menu items and tabs; sentence case for descriptions and footers, as Apple's own apps do.
- **The Share extension keeps its own SwiftUI card**, laid out like the system composition view when writing.
- **Signed out, the card still shows the public post**, fetched from its own server without a token, with the actions disabled and one Connect an Account row.
- **Settings:** a standard Settings scene with panes on the Mac (General, Accounts, Safari, About); the last sidebar item on iPad; a tab on iPhone.
- **Onboarding is two steps:** connect an account, then turn on FediTap in the Share sheet with a Try It button. No feature tour.
- **The Share card uses the medium detent** if the extension can ask for it, large for writing; otherwise full height without a grabber.
- **System colours only.** Every colour is a semantic system colour (label, secondary label, grouped backgrounds, separators, fills, the accent and red for destructive actions and errors), so light, dark, Increase Contrast and the person's accent setting on the Mac work for free. Actions are plain buttons in the accent colour; their on state is the filled symbol and the changed label, not a coloured background. One prominent button per screen at most. Avatars without a photo are grey monograms. No per-action, per-person or status colours (no pink likes, green success or orange warnings).
- **One notice system, by scope.** Every message the app shows belongs to one of four places, with one look each. Apple's own apps do the same (see `docs/research/apple-notice-patterns.md`):
  - *About one account* (signed out, server not responding, an action failed, reply sent): a row at the bottom of that account's card, below its buttons or in their place, separated by a divider like any list row. Symbol, a short Title Case status ("Can't Reach tiny.example", "Couldn't Like", "Signed Out", "Reply Sent"), and at most one trailing action: **Try Again**, **Sign In** or **View Reply**. This is Mail's "Unable to load remote content privately · Load Content" row and Messages' "Not Delivered · Try Again". A state that belongs to one button changes that button in place instead ("Follow Requested", as Messages shows "Delivered").
  - *Accounts that can't act on this link* (another network, no matching post): not one card each, but one section after the cards: the accounts as compact rows (avatar and handle), the reason once in the section footer, and Post Link once. Home keeps a "No Response" accessory listed in the same way rather than hiding it.
  - *About the whole post or the composer* (how the link was found, "Bluesky posts are always public.", "Images won't be sent to blog.example."): a section footer under the section it explains, as Settings does. Footnote style, secondary label colour, full sentences with a full stop, no box.
  - *Nothing to show at all* (offline with nothing cached, not a link, nothing found): a `ContentUnavailableView` with one action ("No Internet Connection" · Try Again; "Nothing to Act On Here" · Open in Browser).
  Rules across all four:
  - **Red means a failed action the person must retry**, as Messages' "Not Delivered": the symbol and the status turn red, always with text. "Signed Out" and "Can't Reach" stay secondary until Try Again fails as well. Over the character limit, the composer footer says "12 over the limit" with the count in red and Post disabled.
  - **Success is quiet.** The button fills or changes label with success haptics; only a reply gets words ("Reply Sent" · View Reply), because it leaves the screen.
  - **No alerts**, except to confirm something destructive (removing an account, discarding a draft). Never an alert at launch or in the Share extension: offline with accounts cached shows the cards with a row on each account that needs the network.
  - **Words:** Try Again, not Retry. Sign In for an account already added; Connect only for adding a new one. Statuses are Title Case fragments with no full stop; explanations are sentences in footers. "Unsupported Server" is a footer on the Connect screen while typing.
  - No toasts, banners or coloured boxes anywhere.
- **To verify on device:** whether `ASWebAuthenticationSession` works inside the Share extension on iOS 26 and macOS 26. If it does, the extension connects in place and the detour through the app goes away.

### Owner decisions (2026-12-21)

- **Price: US$9**, the one-time universal purchase. App Store Connect offers round price points alongside the .99 ones; if US$9.00 isn't offered for the US storefront, use US$8.99. Other storefronts follow Apple's automatic equalisation.
- **License: MIT**, in `LICENSE` at the repository root, covering the web app and the native apps.
- **iCloud sync of the account list is on by default**, with a setting to turn it off.
- **App Store name: FediTap.** The mark is the connected five-armed ⁂ from `tools/icons/`.

### atproto (Bluesky) support

The web app is gaining atproto support upstream ([pull request #26](https://github.com/kasparsd/fedi-tap/pull/26), `docs/plans/atproto.md` on its branch): sign-in with a handle, like, repost and follow as records on the account's own server, previews from the public AppView, and blog pages that name their atproto records. The native apps plan for it from the start, so it arrives as one more backend and needs no new screens.

- **It fits the action cards.** Each account's card resolves the shared link through that account's own backend, so one link can mean different things to different accounts. A Bluesky post gives the Bluesky account's card Like, Repost, Reply and Follow (no Bookmark until its lexicon is stable). The Fediverse accounts are not cards: they are compact rows in one "Other Accounts" section after the cards, with the reason once in its footer and Post Link once. A blog post that names both an ActivityPub object and a Bluesky post (`rel="alternate"` and `at:alternate`) gives each card its own network's object, and the card's header says which when it differs from the page ("Bluesky post").
- **Bridged accounts later.** A post reachable on both networks through a bridge (Bridgy Fed) could become actionable from the other network's card; not in 1.0, but the per-card resolution leaves room for it.
- **Sign-in with a handle.** The Connect field takes `@you@example.social`, a server, `you.bsky.social` or a `did:`; a bare name is tried as a server first and a handle after, as on the web. atproto OAuth is PKCE, PAR and DPoP. The DPoP key is a P-256 key created in the Secure Enclave (non-extractable, in the shared Keychain access group so the Share extension can sign requests). Refresh tokens rotate and are single-use, which the per-device token decision already handles.
- **A native client needs its own client metadata.** atproto's `client_id` is the address of a metadata document; a native app redirects to a custom scheme built from that host reversed (`io.github.kasparsd:/callback` for `kasparsd.github.io`). So the native apps need a `native-client-metadata.json` served by the web app, and the client ID ties FediTap's identity to its host. That makes the roadmap's open question of a dedicated domain a decision to take before the 1.0 release, not after.
- **No atproto library is assumed.** Apple platforms have no reference atproto OAuth client like the browser's `@atproto/oauth-client-browser`. Writing PAR, DPoP proofs and nonce handling in `FediTapKit` keeps the app dependency-free and is a bounded piece of work. Choosing a community Swift package instead is a decision to make when the backend is built.
- **Composer.** Posting to Bluesky and a Fediverse account at once works through the From row as for any two accounts: visibility narrows to Public, the counter uses the smaller limit and names it ("280 of 300, Bluesky"), links and mentions become facets when sent, and the alt text and language carry over.
- **Wording is network-neutral where both apply.** "Like with FediTap" in Safari's context menu rather than "Like on the Fediverse"; "Nothing to act on here" rather than "Not on the Fediverse"; each account card names its service ("Mastodon", "WordPress", "Bluesky") so different buttons per card are explained. The name and the ⁂ mark stay.
- **The Safari extension** detects the atproto head tags (`at:alternate`, `site.standard.document`) besides `rel="alternate"`, with the same states; the badge says what was found on which network.
- **Order of work.** The native 1.0 ships the backends that are merged in the web app when the build starts. If atproto is merged by then, it is in 1.0; the mocks show it either way.

## User flows

The mocks show each of these as a step-by-step flow, on every device it applies to. IDs are used in the mocks and in notes.

| ID | Flow | Devices |
|---|---|---|
| F1 | **First launch**: what FediTap does, connect the first account, enable it in the Share sheet | all |
| F2 | **Share a post, signed in**: Safari › Share › FediTap › post card › your account's card › Like › Liked › Close | all |
| F3 | **Share before connecting**: the extension keeps the link, sends you to the app, sign-in, back to the post | iPhone, Mac |
| F4 | **Reply from the Share sheet**: composer in the sheet, visibility, language, character count, send, failure keeps the draft | all |
| F5 | **Share an article that isn't a Fediverse post**: Write a post with this link, quoted selection, the author's `fediverse:creator` mention | all |
| F6 | **Share photos**: from Photos to a new post with images and descriptions, too many or too large images | iPhone, iPad |
| F7 | **Profile link**: profile card, Follow, Follow requested, recent posts, Mention | all |
| F8 | **Several accounts**: an action card per account, different actions per server, add and remove an account | all |
| F9 | **A new device**: accounts arrive from iCloud, Connect on this Mac with one tap | iPad, Mac |
| F10 | **Session ended**: a revoked token in the extension and in the app, reconnect keeps the action | all |
| F11 | **Write a post in the app**: compose with images, drafts, Handoff to the Mac | all |
| F12 | **Problems**: no network, server refuses, link isn't on the Fediverse, server not supported | all |
| F13 | **System integration**: Shortcuts actions, Control Center control, Action button, Spotlight; on the Mac Share menu, Services and `web+` links | iPhone, Mac |
| F14 | **Settings and about**: accounts, defaults (visibility, language), iCloud sync, open source and the web app, support | all |
| F15 | **Post to several accounts**: choose a second account in From, one lacks images, results per account with one failure, Retry | all |
| F16 | **Safari extension (1.1)**: the card for the current tab, the opt-in Fediverse badge, taking over a foreign server's remote-interaction dialog | all |
| F17 | **Bluesky (atproto)**: connect with a handle, a Bluesky post with Fediverse and Bluesky accounts, a blog post that names both networks, posting to both | all |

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
- **`FediTapKit`**, a Swift package with everything that isn't UI: models, link resolution, the backends, sign-in, the account store, drafts, image preparation. System-only parts (Keychain, Secure Enclave, `ASWebAuthenticationSession`, iCloud) sit behind protocols so the package's logic tests run with `swift test`, including on Linux in CI. It ports the logic in `src/lib/` and its tests, not the Svelte state.
- **One backend per integration, as in the web app.** A `Backend` protocol mirrors the web app's backend contract (`src/lib/backend.js` on the atproto branch): `resolve`, `act`, `undo`, `compose`, `outbox`, `capabilities`, and for links nobody is signed in to, `claims`, `preview` and `discover`. ActivityPub, Mastodon API and atproto are each a folder that conforms to it, registered once in an ordered list; nothing outside a backend's folder names a protocol. Adding a network is adding a folder.
- **Capabilities, not protocol checks, drive the interface.** Each account's backend reports what it can do: which actions (like, repost, bookmark, reply, follow, quote later), visibilities, image count and types, the character limit and how it counts (characters with Mastodon's link and mention rules, or graphemes for atproto), and languages. The action cards, the composer and the counter read these and never ask which protocol an account uses.
- **Neutral identities.** An account's key is a stable identifier its backend supplies: the actor ID for ActivityPub and Mastodon, the DID for atproto (whose server, the PDS, can move). A target's `id` is not assumed to be an HTTPS address (atproto uses `at://` URIs); it carries `link`, the page to open it on, and whatever its backend needs (atproto's `cid`).
- **Targets**: the app (one multiplatform target for iPhone, iPad and Mac), a Share extension (iOS and macOS), App Intents in the app, and a widget extension for the Control Center control. An app group and a Keychain access group are shared by all of them.
- **Project**: an Xcode 26 project with folder-synchronised groups under `apps/apple/`, so files added on disk need no project edits.
- **Release**: universal purchase, App Store Connect, TestFlight for the owner's real-device checks.

## Todos

- [x] Mocks: foundation (model, kit, device frames, gallery) and the iPhone flows (F1–F16)
- [x] Mocks: iPad (regular size class, sidebar, Split View) and Mac (Share menu, Services, `web+` links, Settings window)
- [x] Mocks: screenshots in `docs/native/mocks/` and `docs/native/mocks.md` (iPhone, iPad and Mac, light and dark)
- [x] Mocks: atproto accounts and F17
- [ ] Owner review of the flows and the open questions
- [ ] `FediTapKit` with tests ported from `src/lib`
  - Started in [`apps/apple/FediTapKit`](../../apps/apple/FediTapKit/README.md): the foundation, ActivityPub and Mastodon are ported with tests, and atproto is a skeleton.
- [ ] App, Share extension, intents and control
- [ ] Real-device checks (owner): sign-in round trip, extension memory, opening the app from the extension, each supported server
- [ ] App Store listing, privacy label, license
