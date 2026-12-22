import { inApp, signedIn } from "./helpers.js";

/** @type {import('./index.js').Flow} */
export default {
  id: "F11",
  title: "Write a post in the app",
  group: "App",
  devices: ["iphone", "ipad", "mac"],
  summary: "Compose with images, drafts, Handoff to the Mac.",
  base(w) {
    signedIn(w);
  },
  steps: [
    {
      id: "empty",
      title: "New Post sheet",
      set: (w) => inApp(w, "post"),
      next: "Write something",
      advanceWhen: (w) => w.appDraft.text.length > 0,
      notes: [
        "UX: New Post is an action, not a tab (HIG Tab bars: not “to provide actions”): the glass square.and.pencil button in the Open and Recent toolbars, ⌘N, the Control Center control and the Shortcuts action. It presents the composer as a full-height sheet, with no grabber.",
        "UX: Longer writing happens here; it is the same composer as the Share card, with the same From row, keyboard bar and options.",
        "SwiftUI: `ToolbarItem(placement: .primaryAction) { Button(\"New Post\", systemImage: \"square.and.pencil\") … }` with `.keyboardShortcut(\"n\")`; the composer is one `ComposerView(draft:)` in the shared UI target.",
      ],
    },
    {
      id: "typed",
      title: "Writing",
      set: (w) => {
        inApp(w, "post");
        w.appDraft.text = "Slow software is a feature. Here is a short list of apps that wait for me instead of asking for me.";
      },
      next: "Tap Post",
      advanceTo: "posted",
      advanceWhen: (w) => w.ui.app.sheet === null && w.outbox.length > 0,
      notes: ["UX: The characters left sit in the keyboard bar, quiet until near the limit. Cancel with text asks Delete Draft / Save Draft / Cancel; saved drafts show a tray button in the toolbar."],
    },
    {
      id: "new-post",
      title: "New Post from the File menu",
      devices: ["mac"],
      set: (w) => {
        inApp(w, "open");
        w.ui.mac.menu = "file";
      },
      next: "Choose New Post (⌘N)",
      advanceWhen: (w) => w.ui.app.sheet === "compose",
      notes: [
        "UX: File › New Post ⌘N and File › Post ⌘↩ are the keyboard route; the toolbar button does the same. The Post menu has Like, Repost, Bookmark, Follow and Reply with shortcuts that act on the focused account card (the top one, the most recently used account, by default; the Account menu moves focus), because every toolbar or card action must also be a command. The menu bar is part of the Mac app, so every command is discoverable.",
        "SwiftUI: `.commands { CommandGroup(replacing: .newItem) { Button(\"New Post\") { … }.keyboardShortcut(\"n\") } }`.",
      ],
    },
    {
      id: "split-drag",
      title: "Drag a link from Safari",
      devices: ["ipad"],
      set: (w) => {
        w.ui.layout = "split";
        w.ui.host = "safari";
        w.ui.hostTarget = "article";
        w.ui.shareTarget = "article";
        w.ui.app.tab = "open";
        w.ui.dragging = true;
      },
      next: "Drop the link on the composer (drag the address, or press Enter on it)",
      advanceWhen: (w) => w.appDraft.mode === "link",
      notes: [
        "UX: In Split View, drag the page’s address from Safari onto the FediTap window and the New Post sheet opens with the link as a card, the way Write a Post with This Link does in the Share card.",
        "SwiftUI: `.dropDestination(for: URL.self)` on the composer; the same handler serves a drop on the Mac window and on the app’s Dock icon.",
        "UX: Keyboard: ⌘N new post, ⌘↩ post. Holding ⌘ lists them (the shortcut overlay).",
      ],
    },
    {
      id: "split-dropped",
      title: "Link dropped into the composer",
      devices: ["ipad"],
      set: (w) => {
        w.ui.layout = "split";
        w.ui.host = "safari";
        w.ui.hostTarget = "article";
        w.ui.shareTarget = "article";
        w.ui.app.tab = "open";
        w.dropLink("article");
      },
      next: "Write a line, then Post (⌘↩)",
      notes: ["UX: The link goes to the end of the post when it is sent, so the text stays freely editable; the counter already includes it (23 characters on Mastodon-API servers)."],
    },
    {
      id: "shortcuts",
      title: "Keyboard shortcuts",
      devices: ["ipad"],
      set: (w) => {
        inApp(w, "open");
        w.ui.shortcuts = true;
      },
      next: "(hold ⌘ to see them)",
      notes: ["UX: iPad shows the app’s shortcuts when ⌘ is held: ⌘N new post, ⌘O open a link, ⌘↩ post, ⌘1/⌘2 switch account. Menu items declared with `.keyboardShortcut` appear automatically."],
    },
    {
      id: "images",
      title: "Images with descriptions",
      set: (w) => {
        inApp(w, "post");
        w.appDraft.text = "New seedlings on the windowsill.";
        w.appDraft.images = [
          { id: "i1", hue: 135, scene: "hills", alt: "Small green seedlings in a row of paper pots." },
          { id: "i2", hue: 25, scene: "food", alt: "" },
        ];
      },
      next: "Tap ALT on the second picture, then Post",
      notes: [
        "UX: Up to four pictures in the strip; the photo button in the bar disables itself at the limit. Each has an ALT badge and an x; the description opens on its own screen.",
        "SwiftUI: `PhotosPicker(selection:maxSelectionCount: 4, matching: .images)`.",
      ],
    },
    {
      id: "drafts",
      title: "Drafts",
      set: (w) => {
        inApp(w, "open");
        w.drafts = [
          { ...w.appDraft, id: "d1", text: "Notes for the Saturday market stall…", updated: "Yesterday" },
          { ...w.appDraft, id: "d2", text: "@priya@social.example this is worth a read:", updated: "2 days ago" },
        ];
        w.ui.app.sheet = "drafts";
      },
      next: "Tap a draft",
      notes: [
        "UX: Drafts are app-only: they stay on this device. Posts left unfinished in the Share card (closed early or failed) land here too.",
        "SwiftUI: drafts are JSON files in the app group; `.onContinueUserActivity` for Handoff.",
      ],
    },
    {
      id: "posted",
      title: "Posted, and in Recent",
      set: (w) => {
        inApp(w, "open");
        w.outbox = [{ id: "o1", text: "Slow software is a feature. Here is a short list of apps that wait for me…", accountId: "mira", time: "now" }];
        w.ui.app.tab = "recent";
        w.ui.app.main = "recent";
      },
      next: "(Recent keeps what you did)",
      notes: [
        "UX: Posting closes the sheet, clears the draft and the post shows in Recent (its own tab and sidebar item), so there is somewhere to find it later. No toast and no Undo Send: the list is the confirmation, a success haptic is the moment, and deleting happens in Recent or on the server.",
      ],
    },
    {
      id: "handoff",
      title: "Handoff to the Mac",
      set: (w) => {
        inApp(w, w.device === "mac" ? "open" : "post");
        w.appDraft.text = "Slow software is a feature. Here is a short list of apps that wait for me instead of asking for me.";
        w.ui.handoff = w.device === "mac";
      },
      next: "(the Mac offers the draft in its Dock; click it to continue)",
      notes: [
        "UX: A draft started on the iPhone appears as a Handoff icon in the Mac’s Dock and iPad’s app switcher; opening it continues the same text.",
        "SwiftUI: `NSUserActivity` with `isEligibleForHandoff = true`, text and selected accounts in `userInfo` (images don’t travel; they’re too big).",
        "UX: Decided: Handoff ships in 1.0 if it stays a small `NSUserActivity`; it is the first thing cut if time is short.",
      ],
    },
  ],
};
