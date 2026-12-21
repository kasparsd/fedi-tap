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
      title: "Post tab",
      set: (w) => inApp(w, "post"),
      next: "Write something",
      advanceWhen: (w) => w.appDraft.text.length > 0,
      notes: [
        "UX: Longer writing happens here; it is the same composer as the Share card, with the same From row, counter and options.",
        "UX: The tab bar floats over the content; Post is in the navigation bar, not the keyboard toolbar, so it can’t be missed.",
        "SwiftUI: the composer is one `ComposerView(draft:)` in the shared UI target.",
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
      advanceWhen: (w) => !!w.ui.toast?.text.startsWith("Posted"),
      notes: ["UX: The counter is quiet until near the limit. The drafts button (tray) is always one tap away."],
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
      advanceWhen: (w) => w.ui.app.tab === "post",
      notes: [
        "UX: File › New Post ⌘N and File › Post ⌘↩ are the keyboard route; the sidebar’s Post and the toolbar button do the same. The menu bar is part of the Mac app, so every command is discoverable and gets a shortcut.",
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
        w.ui.app.tab = "post";
        w.ui.dragging = true;
      },
      next: "Drop the link on the composer (drag the address, or press Enter on it)",
      advanceWhen: (w) => w.appDraft.mode === "link",
      notes: [
        "UX: In Split View, drag the page’s address from Safari onto the Post tab and the composer opens with the link as a card, the way Write a post with this link does in the Share card.",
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
        w.ui.app.tab = "post";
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
        inApp(w, "post");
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
      next: "Describe the second image, then Post",
      notes: [
        "UX: Up to four images; the Add photo row says “4 of 4 images” and disables itself at the limit.",
        "SwiftUI: `PhotosPicker(selection:maxSelectionCount: 4, matching: .images)`.",
      ],
    },
    {
      id: "drafts",
      title: "Drafts",
      set: (w) => {
        inApp(w, "post");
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
        w.ui.toast = { id: "t", text: `Posted as ${w.full(w.account("mira") ?? null)}` };
      },
      next: "(Recent keeps what you did)",
      notes: [
        "UX: Posting clears the composer, shows a status, and the post shows in Recent on the Open tab so there is somewhere to find it later.",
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
