import { done, inExtension, inSafari, signedIn } from "./helpers.js";

/** @type {import('./index.js').Flow} */
export default {
  id: "F2",
  title: "Share a post, signed in",
  group: "Share sheet",
  devices: ["iphone", "ipad", "mac"],
  summary: "Safari › Share › FediTap › the post › Like › Liked, Undo › Done.",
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
      title: "Loading the post",
      set: (w) => {
        inExtension(w, "post");
        w.ui.loading = true;
      },
      next: "Wait a moment (the post loads by itself)",
      notes: [
        "UX: The sheet opens at once with a spinner; the link is never shown as an error while loading.",
        "UX: Nothing is sent until a button is pressed.",
        "SwiftUI: `.task { await kit.resolve(url) }` in the extension’s root view; `ProgressView(\"Loading post…\")`.",
        "Risk: Extensions have a small memory limit (~120 MB). Images load on demand, only from the post’s own server.",
      ],
    },
    {
      id: "post-card",
      title: "The post and its actions",
      set: (w) => inExtension(w, "post"),
      next: "Tap Like",
      advanceTo: "liked",
      advanceWhen: (w) => w.reaction("post").liked,
      notes: [
        "UX: The card acts on the one post; it never browses. Tapping the author opens “Open in FediTap” (see next steps in F7).",
        "UX: Post first (who, what, when, which server), then the actions. Done closes; nothing else is required.",
        "UX: Bookmark appears only for Mastodon-API accounts; Reply opens the composer (F4); Follow acts on the author.",
        "SwiftUI: `LazyVGrid` of `Button` with `.buttonStyle(.bordered)`; the toggled state uses `.tint` and a filled symbol with `.symbolVariant(.fill)`.",
      ],
    },
    {
      id: "sending",
      title: "Sending",
      set: (w) => {
        inExtension(w, "post");
        w.ui.busy = "like";
      },
      next: "Wait a moment",
      notes: [
        "UX: Only the tapped button shows progress; the others stay usable (one action at a time is enforced).",
        "UX: Haptic: `.sensoryFeedback(.success, trigger:)` on completion.",
        "Risk: Extensions get suspended quickly; keep the sheet open until the server answers.",
      ],
    },
    {
      id: "liked",
      title: "Liked, with Undo",
      set: (w) => {
        inExtension(w, "post");
        done(w, "like", "post");
      },
      next: "Tap Undo (or another action)",
      advanceWhen: (w) => !!w.ui.toast?.text.startsWith("Undone"),
      notes: [
        "UX: The status says what happened and as whom (“Liked as @mira@social.example”) and offers Undo. It is announced to VoiceOver.",
        "UX: The Like button stays on (filled) so the state is readable without the status.",
        "SwiftUI: a custom overlay (SwiftUI has no toast) with `.glassEffect(.regular, in: .capsule)` and `AccessibilityNotification.Announcement`.",
      ],
    },
    {
      id: "undone",
      title: "Undone",
      set: (w) => {
        inExtension(w, "post");
        w.ui.toast = { id: "u", text: `Undone as ${w.full(w.active)}` };
      },
      next: "Tap Repost and Bookmark",
      advanceWhen: (w) => w.reaction("post").reposted && w.reaction("post").bookmarked,
      notes: [
        "UX: Undo follows the server’s rules: a like or repost is removed; a follow is unfollowed. Posts and replies can’t be undone here.",
        "UX: Tapping a lit button (Liked) also undoes it, with the same status.",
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
      next: "Tap Done",
      advanceWhen: (w) => w.ui.share === null,
      notes: [
        "UX: Actions are independent; each is confirmed and each can be undone from its button.",
        "UX: Only the last status shows; Recent in the app keeps the history.",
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
      next: "Tap Like (FediTap’s own window stays open beside Safari)",
      advanceWhen: (w) => w.reaction("post").liked,
      notes: [
        "UX: With Safari and FediTap side by side, the Share card is a form sheet over the pane that started it (Safari); the FediTap pane keeps its own state. FediTap’s pane is compact, so it shows the tab bar like the iPhone.",
        "SwiftUI: nothing extra. The app adapts to the size class each window is given; the extension presents in the host’s window.",
        "UX: Esc closes the card and ⌘↩ posts from the composer; with a pointer, buttons highlight on hover.",
      ],
    },
    {
      id: "closed",
      title: "Back where you were",
      set: (w) => {
        inSafari(w, "post");
        done(w, "repost", "post");
        w.ui.toast = null;
      },
      next: "Nothing more to do",
      notes: [
        "UX: Done returns to the page. No FediTap UI lingers, no notifications.",
        "SwiftUI: `extensionContext?.completeRequest(returningItems: nil)`.",
      ],
    },
  ],
};
