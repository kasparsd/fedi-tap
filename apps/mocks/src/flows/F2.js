import { done, inExtension, inSafari, looking, signedIn } from "./helpers.js";

/** @type {import('./index.js').Flow} */
export default {
  id: "F2",
  title: "Share a post, signed in",
  group: "Share sheet",
  devices: ["iphone", "ipad", "mac"],
  summary: "Safari › Share › FediTap › the post › your account’s card › Like › Liked › press again to unlike › Close.",
  base(w) {
    signedIn(w);
  },
  steps: [
    {
      id: "safari",
      title: "A post in Safari",
      set: (w) => inSafari(w, "post"),
      next: "Tap Share",
      advanceWhen: (w) => w.ui.share === "system",
      notes: [
        "UX: FediTap is for people who found a post outside their client. Safari is the common case; the same works in Mail, Messages, feeds and chat.",
        "SwiftUI: nothing in the host app. The extension declares `NSExtensionActivationSupportsWebURLWithMaxCount = 1` (and text/images for F5, F6).",
      ],
    },
    {
      id: "share-sheet",
      title: "FediTap in the Share sheet",
      set: (w) => {
        inSafari(w, "post");
        w.ui.share = "system";
      },
      next: "Tap FediTap in the app row",
      advanceTo: "post-card",
      advanceWhen: (w) => w.ui.share === "ext",
      notes: [
        "UX: After the one-time setup FediTap sits in the app row; iOS moves it forward the more it is used.",
        "UX: iPad shows this as a popover; the Mac as the Share menu (`NSSharingServicePicker`).",
        "Q: Ask the system to suggest FediTap only for Fediverse-looking URLs? `NSExtensionActivationRule` predicates can’t inspect page content, so it appears for every web link.",
      ],
    },
    {
      id: "loading",
      title: "Looking up the post",
      set: (w) => {
        inExtension(w, "post");
        looking(w, "mira");
      },
      next: "Wait a moment (the card loads by itself)",
      notes: [
        "UX: The sheet opens at once. The post shows as soon as it is known (here the page itself carried it); the account’s card looks the post up on its own server and shows a skeleton with “Looking Up on social.example…” until then. The link is never shown as an error while loading.",
        "UX: Nothing is sent until a button is pressed.",
        "SwiftUI: `.task(id: account.id) { await backend(for: account).resolve(url) }` in each card, so every card loads on its own; `ProgressView(\"Looking Up on social.example…\")` over redacted placeholders (`.redacted(reason: .placeholder)`).",
        "Risk: Extensions have a small memory limit (~120 MB). Images load on demand, only from the post’s own server.",
      ],
    },
    {
      id: "post-card",
      title: "The post and your account’s card",
      set: (w) => inExtension(w, "post"),
      next: "Tap Like in the card",
      advanceTo: "liked",
      advanceWhen: (w) => w.reaction("post").liked,
      notes: [
        "UX: The card acts on the one post; it never browses. The sheet is titled by what it shows (“Post”), not by the app name; the close button is the standard glass xmark at the leading edge, and there is no Done because nothing is pending.",
        "UX: Post first (who, what, when, which server), then one action card per connected account (here one, so the card is light: just who acts and the actions). Tapping the author row opens the app on that account directly (trailing arrow, no alert; see F7).",
        "UX: The card lists what that account’s server supports: Like, Repost, Bookmark (Mastodon-API servers only), Reply and Follow for the author, which now lives in the card because it differs per account. Actions are labelled icon-over-text buttons in one row, each at least 44 pt, and reflow to icon-beside-text rows at accessibility text sizes. There is no account picker anywhere in the card; see F8 for several accounts.",
        "SwiftUI: `Section` per account in a `List`/`ScrollView`; the actions in `ViewThatFits { HStack { ForEach(actions) { Toggle(isOn:) { Label(\"Like\", systemImage: \"heart\") }.toggleStyle(.button).labelStyle(.verticalIconAbove) } } ; Grid { … } }`; toolbar `Button(role: .close)`; `.presentationDragIndicator(.hidden)` (full height; the medium detent is a question for device testing).",
      ],
    },
    {
      id: "sending",
      title: "Sending",
      set: (w) => {
        inExtension(w, "post");
        w.ui.busy = "like";
        w.ui.busyId = "mira";
      },
      next: "Wait a moment",
      notes: [
        "UX: Only the tapped button shows progress (in its own account’s card); the others stay usable (one action at a time is enforced).",
        "UX: Haptic: `.sensoryFeedback(.success, trigger:)` on completion.",
        "UX: Reduce Motion: no bounce on the symbol (`.symbolEffect(.bounce)` is skipped).",
        "Risk: Extensions get suspended quickly; keep the sheet open until the server answers.",
      ],
    },
    {
      id: "liked",
      title: "Liked",
      set: (w) => {
        inExtension(w, "post");
        done(w, "like", "post");
      },
      next: "Tap Liked again to unlike (or press another action)",
      advanceWhen: (w) => !w.reaction("post").liked,
      notes: [
        "UX: The button itself says it: the heart fills and the label becomes “Liked”, both in the accent colour, with no background fill and no per-action colour; no row, no toast, no Undo button: success is quiet (HIG Feedback: status next to the item it describes). The card already names the account, so there is no “Liked as @mira…” caption; a state line appears only when it adds something (“Follow requested, waiting for approval”, a failure with Retry).",
        "UX: Haptic: `.sensoryFeedback(.success, trigger:)`. VoiceOver: each button’s label includes the account (“Liked, as @mira@social.example”) and `AccessibilityNotification.Announcement(\"Liked\")` confirms.",
        "SwiftUI: `Toggle(isOn:)` with `.toggleStyle(.button)` and the symbol variant `.fill` only while on (the tint is the app’s accent); `.contentTransition(.symbolEffect(.replace))` and `.symbolEffect(.bounce, value:)`; the optional state line is a `Text` in `.footnote`, secondary.",
      ],
    },
    {
      id: "undone",
      title: "Unliked",
      set: (w) => {
        inExtension(w, "post");
        w.ui.status = null;
      },
      next: "Tap Repost and Bookmark",
      advanceWhen: (w) => w.reaction("post").reposted && w.reaction("post").bookmarked,
      notes: [
        "UX: Pressing again undoes it, on the server too: a like or repost is removed, a follow is unfollowed. Posts and replies can’t be undone here. On the Mac ⌘Z does the same through `UndoManager`; on iPhone shake works when the view registers undo.",
        "UX: The button is back to “Like”; the card is the record of that account’s state for this post.",
      ],
    },
    {
      id: "several",
      title: "Several actions",
      set: (w) => {
        inExtension(w, "post");
        done(w, "repost", "post");
        done(w, "bookmark", "post");
      },
      next: "Tap Close (x); on the Mac press Esc or click outside the card",
      advanceWhen: (w) => w.ui.share === null,
      notes: [
        "UX: Actions are independent; each is confirmed by its own button and each can be undone from it.",
        "UX: Each button carries its own state, so nothing is lost when the next one is pressed; Recent in the app keeps the history.",
      ],
    },
    {
      id: "split-view",
      title: "In Split View",
      devices: ["ipad"],
      set: (w) => {
        w.ui.layout = "split";
        w.ui.app.tab = "open";
        inExtension(w, "post");
      },
      next: "Tap Like in the card (FediTap’s own window stays open beside Safari)",
      advanceWhen: (w) => w.reaction("post").liked,
      notes: [
        "UX: With Safari and FediTap side by side, the Share card is a form sheet over the pane that started it (Safari); the FediTap pane keeps its own state. FediTap’s pane is compact, so it shows the tab bar like the iPhone.",
        "SwiftUI: nothing extra. The app adapts to the size class each window is given; the extension presents in the host’s window.",
        "UX: Esc closes the card and ⌘↩ posts from the composer; with a pointer, buttons highlight on hover. Keyboard: ⌘L like, ⇧⌘R repost, ⌘B bookmark are in the Post menu of the FediTap app; in the card Full Keyboard Access reaches every button.",
      ],
    },
    {
      id: "closed",
      title: "Back where you were",
      set: (w) => {
        inSafari(w, "post");
        done(w, "repost", "post");
        w.ui.status = null;
      },
      next: "Nothing more to do",
      notes: [
        "UX: Close returns to the page. No FediTap UI lingers, no notifications. On the Mac the popover closes with Esc or a click outside; there is no Done.",
        "SwiftUI: `extensionContext?.completeRequest(returningItems: nil)`.",
      ],
    },
  ],
};
