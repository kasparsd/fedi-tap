import { done, inExtension, inSafari, signedIn } from "./helpers.js";

/** @type {import('./index.js').Flow} */
export default {
  id: "F7",
  title: "Profile link",
  group: "Share sheet",
  devices: ["iphone", "ipad", "mac"],
  summary: "Profile card, your account’s card with Follow and Mention, Requested on the Follow button, recent posts; browsing further opens the app.",
  base(w) {
    signedIn(w);
  },
  steps: [
    {
      id: "safari",
      title: "A profile in Safari",
      set: (w) => inSafari(w, "profile"),
      next: "Tap Share, then FediTap",
      advanceWhen: (w) => w.ui.share !== null,
      notes: ["UX: Profile URLs (`/@name`, `/users/name`) are recognised like post URLs; the extension asks the server for the actor."],
    },
    {
      id: "card",
      title: "Profile card",
      set: (w) => inExtension(w, "profile"),
      next: "Tap Follow in your account’s card",
      advanceWhen: (w) => w.reaction("profile").follow !== "no",
      notes: [
        "UX: The profile header says who this is, then each of your accounts has a card with Follow and Mention (so each account has its own Following state, and a Mention composes as that account); the first few recent posts follow as plain text. With several accounts see F8.",
        "UX: Locked accounts say so up front, because Follow becomes a request.",
        "SwiftUI: `ScrollView` header + `ForEach(accounts)` cards + `Section(\"Recent posts\")`; recent posts load with the profile (one request).",
      ],
    },
    {
      id: "requested",
      title: "Follow Requested",
      set: (w) => {
        inExtension(w, "profile");
        done(w, "follow", "profile");
      },
      next: "Tap Mention in the card",
      advanceTo: "mention",
      advanceWhen: (w) => w.ui.extView === "write",
      notes: [
        "UX: For a locked account the Follow button changes in place: “Requested” with a `clock`, in secondary label colour (as Messages’ “Delivered”); there is no separate notice row. It stays until the account answers. Pressing the button again withdraws the request.",
        "UX: For an open account it reads “Following”, with no extra line.",
      ],
    },
    {
      id: "more",
      title: "More posts: Open in FediTap",
      set: (w) => inExtension(w, "profile"),
      next: "Tap Open in FediTap",
      advanceWhen: (w) => w.ui.host === "feditap",
      notes: [
        "UX: The Share card acts on the one thing shared and never browses. “More posts”, the author row, a thread: all are plain buttons that say where they go (“Open in FediTap”, with the trailing arrow.up.forward.app symbol). There is no confirmation alert: opening an app destroys nothing (HIG Alerts: use them sparingly).",
        "Risk: On iOS an extension can’t open its app; if verification fails the row shows inline footnote text, “Open FediTap from your Home Screen”, and the item is kept as the app’s next link.",
        "SwiftUI: `Button(\"Open in FediTap\", systemImage: \"arrow.up.forward.app\")` (or `Link`); the app handles `feditap://open?url=…`.",
      ],
    },
    {
      id: "in-app",
      title: "In the app",
      set: (w) => {
        w.ui.host = "feditap";
        w.ui.app.tab = "open";
        w.ui.app.openTarget = "profile";
        w.ui.shareTarget = "profile";
      },
      next: "(the app is where you browse)",
      notes: ["UX: The app opens on the profile with the same card; browsing, threads and longer reading belong here."],
    },
    {
      id: "mention",
      title: "Mention",
      set: (w) => {
        inExtension(w, "profile");
        w.openMention();
      },
      next: "Write your post, tap Post",
      notes: ["UX: Mention opens a new post with the handle filled in, from the account whose card you used. The From row is available (F15) because it is a post, not a reply."],
    },
  ],
};
