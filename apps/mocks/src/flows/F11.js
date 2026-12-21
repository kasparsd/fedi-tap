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
        inApp(w, "post");
        w.appDraft.text = "Slow software is a feature. Here is a short list of apps that wait for me instead of asking for me.";
      },
      next: "(the Mac offers the draft in its Dock)",
      notes: [
        "UX: A draft started on the iPhone appears as a Handoff icon in the Mac’s Dock and iPad’s app switcher; opening it continues the same text.",
        "SwiftUI: `NSUserActivity` with `isEligibleForHandoff = true`, text and selected accounts in `userInfo` (images don’t travel; they’re too big).",
        "Q: Handoff is optional polish for 1.0; keep it in scope?",
      ],
    },
  ],
};
