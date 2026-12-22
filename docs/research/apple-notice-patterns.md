# How Apple shows notices, errors and status in its own apps

Research for FediTap's native-app mocks (iOS 26, iPadOS 26, macOS 26). Written 2026-12-21.

**How to read the confidence marks.** "Verified" means the text was fetched from the cited Apple page during this research. "(unconfirmed)" means it comes from memory of the shipping apps, a forum thread or a secondary source, and no Apple page or screenshot I could read confirmed the exact copy or visual treatment. This research could read text only, not screenshots, so almost every visual detail (symbol, colour, type style) is unconfirmed unless an Apple page says it. Check those on a device before the mocks claim to be copies.

Where a search turned up nothing, that is stated. Nothing here was invented to fill a gap.

## 1. What Apple's guidelines say (all verified)

These are the rules the examples below follow. URLs are Apple's DocC JSON for the HIG pages, which load without a browser (`https://developer.apple.com/tutorials/data/design/human-interface-guidelines/<page>.json`); the human page is the same path under `https://developer.apple.com/design/human-interface-guidelines/<page>`.

- **Match interruption to importance; prefer in-context status over alerts.** HIG Alerts: "Avoid informational-only alerts. Prefer in-context alternatives, such as Mail's indicator for an unavailable server connection." HIG Feedback: "The most effective feedback tends to match the significance of the information to the way it's delivered", and status can be "passive: display status information in a passive way so that people can view it when they need it." Source: `alerts`, `feedback`.
- **Don't alert at launch.** "Don't show alerts at app launch. For a startup problem like no network, consider cached or placeholder data with a nonintrusive label." Source: `alerts`. This applies directly to the Share extension and to the app opening offline.
- **Status goes next to the thing it describes.** "Consider integrating status feedback into your interface… near the items it describes." Source: `feedback`. This is the basis for notices on an account's own card.
- **People expect success.** "People expect success, so they only need to know when it doesn't." Confirmations are for "sufficiently important" activities. Source: `feedback`. So "reply sent" should be quiet.
- **Failures must be explained.** "Show people when a command can't be carried out and help them understand why." Source: `feedback`.
- **Error copy.** "Display it as close to the problem as possible, avoid blame, and be clear about what someone can do to fix it." "Interjections like 'oops!' or 'uh-oh' are typically unnecessary and can sound insincere." Example: "'That password is too short' isn't as helpful as 'Choose a password with at least 8 characters.'" Avoid "Invalid name." Source: `writing`.
- **Button labels.** "Almost always best to use a verb." Alert buttons are one or two words in title-style capitalisation without ending punctuation ("View All", "Reply", "Ignore"). Alert titles that are complete sentences use sentence-style capitalisation and punctuation; fragments use title style with no punctuation. Informative text is only added "if it adds value", in complete sentences. Source: `alerts`, `writing`.
- **Tone.** "Be direct, and use a neutral, approachable tone. Don't be oblique or accusatory, and don't mask the severity of the problem." Source: `alerts`.
- **Colour.** Use dynamic system colours "as intended"; "don't use … secondaryLabel color as a background color." "Avoid relying solely on color … communicate essential information", so pair colour with text or a glyph. "Avoid using the same color to mean different things." Source: `color`. The HIG has no explicit "red means error" rule (the page only warns that red's meaning is cultural), so the plan's "red only for an error that needs the person to act" is FediTap's own rule, not Apple's.
- **Symbols.** Outline variants "work well in toolbars, lists, and other places where you display a symbol alongside text"; fill variants indicate selection. Hierarchical rendering gives one colour at several opacities. Source: `sf-symbols`. The page names no warning symbol.
- **Liquid Glass is for controls and navigation, not content.** "Don't use Liquid Glass in the content layer… use standard materials." "Use the regular variant… when components have a significant amount of text, such as alerts." Source: `materials`. A notice is content, so it gets no glass.
- **Sheets.** Single-view sheet: Cancel on the leading edge of the top toolbar, Done on the trailing edge; Done is always paired with Cancel; swiping down with unsaved changes should show an action sheet to confirm. Source: `sheets`. This is why the system keeps Post and Cancel at the top of the composer even though reaching them is far.
- **Inline tips exist, but for teaching.** "Display a popover tip when you want to preserve the content flow, or an inline tip when you want to ensure that surrounding information is visible… one or two sentences." Source: `offering-help` (API: TipKit `TipView`). This is the only first-party inline "banner with a dismiss" and it is for feature education, not errors. Don't use it for notices.
- **Sign-in.** The HIG names "Sign In" as the label ("Always identify the authentication method you offer"). It has nothing on session expiry or re-authentication. Source: `managing-accounts`.
- **Text fields.** Validate as people type or at the right moment; the page says nothing about character limits or helper text. Source: `text-fields`, `entering-data`. Apple gives no rule for a counter.
- **Settings.** The HIG settings page says nothing about footers. Footer text is a UI-framework convention, not a documented guideline. Source: `settings`, `lists-and-tables`.

## 2. APIs (verified unless noted)

- **Section footer.** `Section { … } footer: { Text(…) }`, i.e. `init(content:footer:)` and `init(content:header:footer:)`; iOS 13+, macOS 10.15+. Footer text in a grouped `List`/`Form` renders in the system's footnote-sized secondary style by default (unconfirmed on the exact style; the doc page does not describe rendering). Source: https://developer.apple.com/documentation/swiftui/section
- **`ContentUnavailableView`.** iOS 17+, macOS 14+. `init(label:description:actions:)`, `init(_:systemImage:description:)`, plus `ContentUnavailableView.search` and `.search(text:)` for no results. Apple's own example: `Label("No Mail", systemImage: "tray.fill")` with description "New mails you receive will appear here." Its doc says to use it "when a view's content can't be displayed, for example because of a network error, a list with no items, or a search that returns no results." Source: https://developer.apple.com/documentation/swiftui/contentunavailableview
- **UIKit equivalent.** `UIContentUnavailableConfiguration` (`contentUnavailableConfiguration` on views and controllers; `.loading()`, `.search()`, `.empty()`), iOS 17+ (unconfirmed: the DocC JSON URL I tried returned 404, so this is from memory).
- **Alerts.** `alert(_:isPresented:presenting:actions:message:)`, iOS 16+, macOS 13+. Roles `.cancel` and `.destructive`; with no actions the system adds "OK"; message is unstyled text only. Source: https://developer.apple.com/documentation/swiftui/view/alert(_:ispresented:presenting:actions:message:) 
- **Bottom bars.** `safeAreaInset(edge:)` (iOS 15+) and the new `safeAreaBar(edge:alignment:spacing:content:)` (iOS/macOS 26+), which also extends the scroll edge effect under the bar. Sources: https://developer.apple.com/documentation/swiftui/view/safeareainset(edge:alignment:spacing:content:) and https://developer.apple.com/documentation/swiftui/view/safeareabar(edge:alignment:spacing:content:). Relevant only if FediTap ever wants a persistent bottom status line like Mail's; the plan doesn't.
- **No public toast or banner API (not found).** I found no SwiftUI or UIKit toast API in the docs I read, and the search surfaced only third-party packages (AlertToast, SimpleToast and others) plus a developer-forum thread about CallKit showing a system-owned top toast on iOS 26 (https://developer.apple.com/forums/thread/811626). A negative can't be proven from search, so treat "there is no toast API" as **likely, not confirmed**. The plan's "no toasts" is consistent with that.
- **Symbols and colour modifiers.** `Label`, `Image(systemName:)`, `.symbolRenderingMode(.hierarchical)`, `.foregroundStyle(.secondary)`, `.font(.footnote)`, `.badge(_:)` for row counts, `.sensoryFeedback(.success, trigger:)` (iOS 17+, unconfirmed here) for the quiet confirmation.

## 3. Examples from Apple's own apps

Each entry: app and place; what it says; treatment; action; API; what FediTap should copy. "Unconfirmed" applies to treatment unless the line says verified.

### Mail

1. **Mail Privacy Protection banner inside a message** (iOS 18/26, also macOS).
   - Says (verified): "Unable to load remote content privately", with a **Load Content** button. At the top of the email. Tapping it loads the content without Mail Privacy Protection. Source: https://support.apple.com/102289
   - Treatment (unconfirmed): a single-line notice in the message header area, secondary-style text and a plain accent-coloured button on the trailing side; no coloured box, no icon that I could confirm.
   - API: custom UIKit/WebKit view in Mail, not a public component.
   - Copy: this is the closest first-party precedent for FediTap's row at the bottom of an account's card: one plain sentence about *this* thing and one trailing action. The sentence describes the situation; it doesn't say "Error". The button is a verb phrase in Title Case.
2. **Mailbox status line** (iOS bottom toolbar; macOS under the message list).
   - Says: "Updated Just Now", "Checking for Mail…", and on failure the connection state ("Cannot Get Mail" is the alert text). Source: iPhone Life walkthrough (secondary): https://iphonelife.com/content/email-wont-update. The HIG itself calls this "Mail's indicator for an unavailable server connection" (verified: `alerts`), which confirms such an indicator exists but not its wording. The exact offline wording ("No Connection"?) is unconfirmed; one search returned nothing for it.
   - Treatment (unconfirmed): centred two-line status in the bottom toolbar, secondary label colour, small type, "Updated Just Now" under the unread count.
   - Copy: server-unreachable and offline are *status*, not alerts. Passive text near the content.
3. **"Cannot Get Mail" alert.**
   - Says: "Cannot Get Mail — The connection to the server failed" (community-reported wording, unconfirmed). Apple's article for the failure suggests checking credentials or removing and re-adding the account: https://support.apple.com/102578
   - Treatment: a modal alert with OK, shown when the person is actively fetching mail.
   - Copy: the sentence structure "what failed — why" is useful; but Apple itself prefers the in-context indicator (see HIG quote), so FediTap should not alert for this.
4. **Account problems, "Account Error" / "Not Connected" / Outbox send failures.** Not confirmed. No Apple page I fetched shows the strings or screenshots. Don't copy them literally.

### Messages

5. **"Not Delivered".**
   - Says (verified): a failed message shows a red exclamation mark with an alert that says "Not Delivered"; tap the red exclamation mark, then **Try Again**; then **Send as Text Message** if it still fails. "Messaging rates may apply." Source: https://support.apple.com/en-gb/118433. The same page names the auto-fallback setting "Reply as Text Message" under Settings > Apps > Messages; an older search summary called it "Send as Text Message", so the setting name differs between iOS versions.
   - Treatment: red exclamation circle trailing the bubble, red "Not Delivered" text under it (colour of the text unconfirmed on iOS 26). Tap opens a menu/sheet with the two actions.
   - API: custom; the action menu is a `confirmationDialog`-style sheet (unconfirmed).
   - Copy: this is the model for "an action failed" on an account's card: red symbol, short fragment, retry offered as **Try Again**. It is also Apple's wording for retry. FediTap's plan says "Retry"; Apple's word is **Try Again**.
6. **"Delivered" / "Read" under the last bubble.**
   - Says (secondary sources, unconfirmed): "Delivered" appears under the sender's last message; "Read" with the time if read receipts are on; shown only for iMessage/RCS. Source: Apple Community answers such as https://discussions.apple.com/thread/255860293, and no official Apple page found.
   - Treatment (unconfirmed): footnote-size, secondaryLabel, right-aligned under the bubble; no icon.
   - Copy: success status is a secondary-colour word attached to the thing, no box. This is the model for "reply sent" / "follow requested": a plain word in secondary colour that replaces the buttons' state.

### Settings

7. **Top-of-Settings suggestion rows.**
   - What's there: a "Finish Setting Up Your iPhone" row with a red badge count, "Apple Account Suggestions" / "Update Apple Account Settings" rows, and storage-almost-full prompts. A guide describes a checklist reached from the row near the top, varying by model, region and carrier (secondary source). Sources: https://www.techradar.com/uk/phones/iphone/i-wish-apple-would-just-stop-that-crap-apple-has-added-persistent-ads-to-ios-and-its-driving-users-crazy (about promoted rows) and Apple Community threads, e.g. https://discussions.apple.com/thread/254975744 (could not be fetched; a redirect to support.apple.com). The exact copy is **unconfirmed**; I did not find an Apple page that quotes it.
   - Treatment (unconfirmed): a normal list row with a leading icon, title and subtitle in the standard styles, a red numeric badge at the trailing edge, and a disclosure chevron; tapping it pushes a detail screen.
   - API: `List` row with `.badge(_:)` (which is the documented way to show a count) or `LabeledContent` (unconfirmed which).
   - Copy: **a notice that needs a person to act is a normal row** that navigates, with one red badge as the only red. Don't make it a coloured card. Useful for FediTap's *app-level* issue (e.g. "an account needs signing in again") if it ever needs to be raised outside a card; the plan doesn't have one yet.
8. **Wi-Fi "No Internet Connection" and "Weak Security".**
   - Says: a status subtitle under the connected network's name; "Weak Security" under a network that uses WPA/WPA2 or lower; tapping the (i) button gives details. Sources: Apple Community, e.g. https://discussions.apple.com/thread/252776751 (user-written, unconfirmed). The exact "No Internet Connection" subtitle was not confirmed by any source I could read.
   - Treatment (unconfirmed): subtitle line in secondaryLabel under the title, with a trailing (i) button and a blue checkmark on the connected row.
   - Copy: for an account that can't act, a **subtitle in the row** ("Not on Mastodon") is exactly how Settings reports a per-item problem. No symbol is needed.
9. **Section footers explaining options.** Apple's Settings uses footers for explanations, e.g. under Mail's Privacy Protection toggle (unconfirmed wording). The behaviour is verified at the API level (Section footer, above) but not by a particular Apple screenshot. Treatment: sentence case, full sentences with a period, footnote size, secondaryLabel, no box, placed directly under the section it explains.
10. **Software Update failure.** Apple documents the alerts: "Unable to Check for Update. An error occurred while checking for a software update." and "Unable to Check for Update. Checking for a software update failed because you are not connected to the internet." Source: https://support.apple.com/HT201435 (via search result; the page body wasn't fetched). Pattern: **a fragment title naming what failed, then one sentence of why**. The offline version names the cause (not connected), no blame.
11. **Passwords "Security Recommendations."** Apple's guide describes a weak or compromised password as a recommendation with an explanation and a **Change Password** action (the exact button label could not be confirmed on iOS 26; a McAfee guide calls it "Change Password on Website"), and lets you hide it with a "Reset Hidden Security Recommendations" option. Source: https://support.apple.com/guide/iphone/change-weak-or-compromised-passwords-iphd5d8daf4f/ios (page body not readable). Treatment unconfirmed. Copy: the explanation sits in the row/detail and the single action is a verb.

### Photos

12. **Library status footer.**
   - Says (verified): a status message at the bottom of the library, below the name and photo count. Messages include "Low Data Mode", "Low Power Mode", "Optimizing Battery Power", "Optimizing System Performance", "Poor Network Connection", "Low Battery", "[Device] Needs to Cool Down", "Move Photos to Personal Library to Continue Syncing", and a "Syncing with iCloud Paused" caption. Offered actions are a **Sync Now** option where it applies; otherwise "wait a few minutes for syncing to resume." On iPhone it sits in Collections > profile button (iOS 18+). Source: https://support.apple.com/en-us/101559
   - Treatment (unconfirmed): centred secondary-colour text under the library count, with the action as a plain text button; no icon, no box.
   - Copy: the status names the *cause* in two to four Title Case words, not a sentence, and the action is a verb button underneath. This is the nearest precedent for a footer-like status on a whole screen.

### Find My and Home

13. **Find My offline rows.**
   - Says (verified): the labels "Offline", "No location available", "Location Services Off". "Offline" can mean powered off, not on a known network, or more than 24 hours since last connection when Send Last Location is on. You can still send commands, which "reach the device only after it is turned on and connected." Source: https://support.apple.com/118258. Another Apple page ("Use Find My to locate your lost Apple device") uses "No location found" after seven days (from a search summary, unconfirmed against the page body).
   - Treatment (unconfirmed): the status replaces the location line under the device name, in secondaryLabel.
   - Copy: status as the row's subtitle, with the fuller explanation reachable by tapping, again with no colour.
14. **Home "No Response".**
   - Says (verified): "No Response" appears next to a smart-home accessory made by a manufacturer other than Apple. Source: https://support.apple.com/102056
   - Treatment (unconfirmed): replaces the status line on the accessory's tile; the tile dims. Tap for the accessory's settings.
   - Copy: **the unavailable thing stays in the list, dimmed and labelled**, rather than being hidden or turned into an alert. Supports the plan's "accounts that can't act" rows.

### Safari

15. **Security warning page.**
   - Says (verified): Apple's article lists "Not Secure", "Website Not Secure" and "This Connection Is Not Secure" as the warnings, for expired/illegitimate certificates, outdated TLS, unencrypted login pages or HTTP. Source: https://support.apple.com/102279. The full-page text and button names ("Show Details", "Visit This Website", "Go Back") are **unconfirmed**; searches did not return Apple's own copy.
   - Treatment: a full-page replacement of the web content with a title, a paragraph and buttons.
   - Copy: this is the full-screen precedent for (d): when nothing can be shown, a title + explanation + one or two actions.

### Empty states: Files, Notes, Reminders, Music, News, App Store

16. **`ContentUnavailableView` itself** is the system's empty state (iOS 17+). The doc example is "No Mail" / "New mails you receive will appear here." with `tray.fill`; the standard search state reads "No Results" with a magnifying glass and "Check the spelling or try a new search." (the second string is from memory, unconfirmed). Source: https://developer.apple.com/documentation/swiftui/contentunavailableview. Which first-party apps use it exactly, and the offline wording in Music, App Store and News ("You're Offline" and similar), I **could not confirm** from any source I could read; the searches returned only community threads and no screenshots.
   - Treatment: a large secondary-coloured symbol, a title in headline weight, a description in secondary label, optional bordered buttons.
   - Copy: Title Case fragment title, one sentence of description, at most one or two buttons.

### macOS 26

17. **Alerts and sheets.** macOS alerts use the caution symbol sparingly, can include a suppression checkbox, accessory view and Help button; and "avoid displaying an alert that scrolls." Source: `alerts` (verified). Default buttons go on the trailing side.
18. **Settings windows.** The HIG says only that settings use panes and a standard title (verified: `settings`). Footers in the System Settings window are as on iOS: grouped-form section footers in secondary label colour. This is the same `Section` footer API on macOS 10.15+ (verified); the look in Tahoe is unconfirmed.
19. **Mail on the Mac.** The status indicator is under the message list. I found nothing confirming a banner below the toolbar. Several search threads about Mail failing after macOS 26.0.1 were found but none of them show Apple's error copy. Not usable as a source.
20. **Xcode-like inline issues.** Not researched; there is no reason to use a developer-tool pattern in a consumer app.

### Liquid Glass era

21. **No new status/banner treatment found for content.** What changed in iOS 26 is the navigation layer: glass toolbars, scroll-edge effects, `safeAreaBar`, and updated HIG guidance (the toolbars page was updated 2025-12-16: "Reduce the use of toolbar backgrounds and tinted controls"). Sources: `toolbars`, `materials`, `safeAreaBar` (all verified). I found no iOS 26 change to how Settings, Mail or Photos present notices. A notice therefore stays flat content, never glass.

## 4. What the examples agree on

- **Per-item problems are text attached to the item**: a subtitle (Wi-Fi, Find My, Home), a trailing fragment (Messages), or a one-line notice with one button (Mail's Load Content). None of them is a coloured box.
- **Whole-screen status is passive text at the bottom** (Mail's status line, Photos' library footer), in secondary colour, with at most one plain button.
- **Alerts are for interruptions the person caused**, not for background state. Apple's HIG says so in as many words.
- **Nothing is hidden when it can't work.** It stays listed, labelled, dimmed.
- **Red is rare.** Messages' failed send and the Settings badge count are the visible examples; everything else is secondary label.
- **Copy**: sentence case for full sentences with a period (footers, explanations); Title Case for fragments, titles and buttons; verbs on buttons; no "Oops", no "Error", no blame; "Try Again" for retry; "Sign In" for authentication.

## 5. Mapping to FediTap

### 5.1 The four scopes: validated

The plan's four scopes (account row, one section for accounts that can't act, section footers, `ContentUnavailableView`) match what Apple does. Specifically:

- **(a) Row at the bottom of an account's card**: matches Mail's Load Content notice and Messages' failed-send treatment. Keep it. One refinement: the plan says "Symbol, one plain sentence in the footnote style, and at most one trailing action". Apple's per-item status is often **a fragment without a full stop** ("Not Delivered", "No Response", "Offline"). Use fragments for states and a full sentence with a period only when the sentence explains a cause.
- **(b) One section for accounts that can't act, reason in the footer**: no single Apple screen does exactly this, but Home's dimmed "No Response" accessories and Settings' grouped footers support it. Keep it. **Use the footer for the reason** and give each row its own short subtitle only if the reasons differ.
- **(c) Section footers**: the plain Settings convention. Keep it. Sentence case, full sentence, period, footnote, secondaryLabel.
- **(d) `ContentUnavailableView`**: Apple's own doc names "a network error" as the use. Keep it. Add `ContentUnavailableView.search` only if there's a search field (there isn't).

### 5.2 Changes to the plan

Recommend these edits to the "One notice system, by scope" bullet:

1. **Rename "Retry" to "Try Again", and "Connect" (for a signed-out account) to "Sign In".** Apple's retry word is "Try Again" (Messages, Software Update); the HIG's word for authentication is "Sign In". Keep "Connect" only for adding a *new* account.
2. **Allow an alert in exactly one place: confirming something destructive** (removing an account, or discarding a draft on swipe-down: the HIG says to use an action sheet for the latter). Everything else stays in-context, as the HIG asks. The plan's "no toasts, banners or coloured boxes" stays; note that Mail's own Load Content notice is the scope-(a) row, not a banner.
3. **Add "quiet success" to the rules.** The HIG says people "only need to know when it doesn't" succeed. A successful action changes the button state (filled symbol, changed label) and plays `.sensoryFeedback(.success)`; no message. "Reply sent" is the only success that gets words, because the composer is dismissed and the person needs to see where it went: the account's card shows "Reply sent" with a **View Reply** action.
4. **Say how red is used, precisely.** Red on the symbol and the fragment for a failed action that the person must retry (Messages' model). Everything else, including "session ended", stays secondaryLabel with an accent-coloured button, because it is a state, not a failure. Never red for warnings that only inform. Always pair colour with text (the HIG's "don't rely solely on color").
5. **Add a rule for the composer's character count.** Apple has no first-party counter, so this is FediTap's own pattern: footer under the text area, secondaryLabel; when over the limit the count turns systemRed *and* the text says how many are over ("12 over the limit"), and Post is disabled. No alert.
6. **State the offline rule.** The Share extension and app launch must not alert. Offline with nothing to show: `ContentUnavailableView`. Offline with accounts cached: show the cards, and the Post/Like buttons that need the network show the row notice "No Internet Connection".

### 5.3 Case by case

Symbols below are SF Symbols names I believe exist (unconfirmed which exist in the OS 26 symbol set; check in the SF Symbols app). Colour: "secondary" = `.secondary`/secondaryLabel; "red" = `Color.red` (systemRed).

| Case | Scope | Apple pattern and model | Copy (draft) | Symbol, colour | Placement | Plan change? |
|---|---|---|---|---|---|---|
| **Account session ended** | (a) | Mail's Load Content notice: one fragment and one trailing action; Settings' account row for the "needs action" idea | "Signed Out" fragment, or "Sign in again to use this account." Button: **Sign In** | `person.crop.circle.badge.exclamationmark`, secondary; button in accent | Last row in the card, under its divider, replacing the action buttons (they can't work) | Rename Connect → Sign In |
| **Server unreachable (Try Again)** | (a) | Messages' failed send plus Software Update's "Unable to Check for Update" wording | "Can't Reach mastodon.example." fragment or "mastodon.example isn't responding." Button: **Try Again** | `wifi.exclamationmark` or `exclamationmark.circle`, secondary (red only after Try Again also fails) | Same row; keep the buttons disabled above it | Rename Retry → Try Again; make red conditional |
| **Follow requested / pending** | (a) | Messages' "Delivered": a plain secondary-colour word that replaces the button state | "Follow Requested" fragment | `clock`, secondary | The Follow button becomes this fragment, in place; no separate row | None |
| **An action failed** (like, repost, follow, post) | (a) | Messages "Not Delivered" | "Couldn't Like" or "Couldn't Post"; the reason only if it helps ("The server said the post is gone.") Button: **Try Again** | `exclamationmark.circle.fill`, **red**, text red or secondary (iOS 26 colour unconfirmed) | Row at bottom of the card; the button that failed returns to its normal state | Make this the only red case |
| **Reply sent** | (a) | Quiet success: HIG feedback. Messages' "Delivered" | "Reply Sent" fragment with **View Reply** | `checkmark`, secondary | Replaces the card's buttons for that account; the composer dismisses | Add the quiet-success rule |
| **Accounts that can't act on this link** | (b) | Home's dimmed "No Response" tiles, and a footer reason as in Settings | Section header "Other Accounts"; footer: "These accounts are on a network where this link can't be found." plus "Post Link" button once | Avatar and handle only, no symbol; secondary text | One section after the cards, as the plan has it | None; keep reasons in the footer |
| **Link found on page vs through server** | (c) | Settings footer | "Found through the page's own markup." / "Found by looking it up on your server." as one sentence under the post | none | Footer under the section that shows the post | None |
| **Composer warning: images won't go to an account** | (c) | Settings footer under the From row | "Images won't be sent to blog.example." | none (or `photo`, secondary) | Footer under the From/accounts section, shown only when it applies | None |
| **Composer warning: Bluesky is always public** | (c) | Settings footer under the visibility row | "Bluesky posts are always public." | none | Footer under the visibility row | None |
| **Character limit exceeded** | (c) | No Apple model (the HIG is silent); FediTap's own, consistent with sentence-case footers and the colour rule | "12 over the limit" with the count; Post disabled | none; count in red once over | Footer under the text area, or trailing in the keyboard-adjacent bar | Add the rule (5.2 item 5) |
| **Offline** | (d), or (a) when accounts are cached | HIG: no alert at launch; Settings Wi-Fi's "No Internet Connection" wording; `ContentUnavailableView` | Title "No Internet Connection"; description "FediTap needs a connection to look up this link."; **Try Again** | `wifi.slash`, secondary (the view's default) | Full view when nothing is cached; otherwise a row per account | State the offline rule |
| **Link not on any network** | (d) | `ContentUnavailableView`, like "No Results" | Title "Nothing to Act On Here" (the plan's wording); description "This link isn't a post FediTap can find on the Fediverse or Bluesky." Button: **Open in Browser** | `link.badge.questionmark` or `magnifyingglass`, secondary | Whole view | None |
| **Unsupported server** | (a) if there's an account, otherwise (d) | Software Update's two-part pattern (fragment, then why); Safari's "Not Secure" title-only warnings | "Unsupported Server" fragment; description "This server doesn't offer the sign-in FediTap needs." | `exclamationmark.triangle`, secondary | Under Add Account's field as a footer while typing; a `ContentUnavailableView` isn't needed | Add as a footer case of the Connect screen |

### 5.4 Spacing and layout (what I could and couldn't confirm)

Apple's documentation doesn't give point values for list row padding, footer spacing or symbol sizes, and I found no first-party number to copy. Take them from the system defaults rather than inventing them: use `List`/`Form` with `Section` footers so the system sets the spacing; use `Label` so the symbol aligns with text; use `.font(.footnote)` for the status text. The card is a custom container, so the bottom row should sit inside the card's own padding with a standard divider above it, matching a `List` row's separator inset. (unconfirmed: exact insets; check on device.)

### 5.5 Where the plan is already stricter than Apple

Apple does use a few things the plan rules out: coloured badges (Settings), inline banners (Mail Load Content), and alerts for failures that the person triggered (Mail's "Cannot Get Mail"). The plan's stricter line is a design choice and fine, but don't cite those apps as proof that Apple "never" does it. The accurate claim is "Apple's per-item status is plain text, with colour reserved for a count badge or a failed send."

## 6. Not found or not confirmed

- Exact copy and treatment of Mail's "Account Error" and "Not Connected" states, Outbox failures, and the offline status wording.
- Settings' top-of-screen suggestion rows: the exact strings, and the iOS 26 appearance.
- Wi-Fi's "No Internet Connection" subtitle (only community mentions).
- Safari's full error page copy and buttons.
- Offline states in Music, News and the App Store, and the exact use of `ContentUnavailableView` in Files, Notes and Reminders.
- Wallet.
- macOS 26 System Settings footer look, and Mail's banner on macOS.
- The `UIContentUnavailableConfiguration` doc page (404 on the DocC JSON).
- A negative: no public toast API in SwiftUI/UIKit (likely, not proven).

## 7. Sources

Apple, fetched and read:

- https://developer.apple.com/design/human-interface-guidelines/alerts
- https://developer.apple.com/design/human-interface-guidelines/feedback
- https://developer.apple.com/design/human-interface-guidelines/writing
- https://developer.apple.com/design/human-interface-guidelines/color
- https://developer.apple.com/design/human-interface-guidelines/loading
- https://developer.apple.com/design/human-interface-guidelines/managing-accounts
- https://developer.apple.com/design/human-interface-guidelines/sheets
- https://developer.apple.com/design/human-interface-guidelines/toolbars
- https://developer.apple.com/design/human-interface-guidelines/offering-help
- https://developer.apple.com/design/human-interface-guidelines/text-fields
- https://developer.apple.com/design/human-interface-guidelines/entering-data
- https://developer.apple.com/design/human-interface-guidelines/sf-symbols
- https://developer.apple.com/design/human-interface-guidelines/materials
- https://developer.apple.com/design/human-interface-guidelines/settings
- https://developer.apple.com/design/human-interface-guidelines/lists-and-tables
- https://developer.apple.com/documentation/swiftui/contentunavailableview
- https://developer.apple.com/documentation/swiftui/section
- https://developer.apple.com/documentation/swiftui/view/alert(_:ispresented:presenting:actions:message:)
- https://developer.apple.com/documentation/swiftui/view/safeareainset(edge:alignment:spacing:content:)
- https://developer.apple.com/documentation/swiftui/view/safeareabar(edge:alignment:spacing:content:)
- https://support.apple.com/102289 (Mail: Unable to load remote content privately)
- https://support.apple.com/en-gb/118433 (Messages: Not Delivered)
- https://support.apple.com/en-us/101559 (Photos: iCloud sync status)
- https://support.apple.com/118258 (Find My offline)
- https://support.apple.com/102056 (Home: No Response)
- https://support.apple.com/102279 (Safari: Not Secure warnings)
- https://support.apple.com/102578 (Mail: can't receive email; search result, body not fetched)
- https://support.apple.com/HT201435 (Software Update alerts; search result, body not fetched)

Secondary, used only where marked unconfirmed:

- https://iphonelife.com/content/email-wont-update
- https://discussions.apple.com/thread/255860293
- https://discussions.apple.com/thread/252776751
- https://developer.apple.com/forums/thread/811626
